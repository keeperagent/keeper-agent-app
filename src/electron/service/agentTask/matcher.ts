// Asks the AI which agent fits a task that has no agent
import {
  IAgentTask,
  IAgentProfile,
  IAgentSkill,
  IMcpServer,
  IPreference,
  LLMProvider,
} from "@/electron/type";
import { agentProfileDB } from "@/electron/database/agentProfile";
import { agentSkillDB } from "@/electron/database/agentSkill";
import { mcpServerDB } from "@/electron/database/mcpServer";
import { preferenceService } from "@/electron/service/preference";
import { logEveryWhere } from "@/electron/service/util";
import { createLLM } from "@/electron/agentCore/llm";
import { isLLMConfigured } from "@/service/llmSetting";
import { codexCliAuth } from "@/electron/agentCore/codexCli/codexCliAuth";

const LLM_MATCH_TIMEOUT_MS = 15_000;
// after an error the AI is asked again in 1 minute, then 2, 4... up to 1 hour
const FIRST_RETRY_MS = 60 * 1000;
const MAX_RETRY_MS = 60 * 60 * 1000;

type IAnswer = {
  prompt: string;
  agentId: number | null; // null: no agent fits
  askAgainAt: number;
  failCount: number;
};

// read once for all waiting tasks
export type IMatchContext = {
  preference: IPreference;
  provider: LLMProvider;
  activeAgents: IAgentProfile[];
  allSkills: IAgentSkill[];
  allMcpServers: IMcpServer[];
};

// the skills or MCP servers of one agent, as the AI sees them
const describeByIds = (
  listId: number[] | undefined,
  listItem: (IAgentSkill | IMcpServer)[],
) =>
  (listId || []).flatMap((id) => {
    const item = listItem.find((candidate) => candidate.id === id);
    return item
      ? [{ name: item.name, description: item.description || "" }]
      : [];
  });

class AgentMatcher {
  private mapAnswer = new Map<number, IAnswer>(); // task id -> answer of the AI
  private isAsking = false;

  buildContext = async (): Promise<IMatchContext | null> => {
    const [preference, prefErr] = await preferenceService.getOnePreference();
    if (prefErr || !preference) {
      return null;
    }

    const mainProfile = await agentProfileDB.getMainAgentProfile();
    const provider =
      (mainProfile?.llmProvider as LLMProvider) || LLMProvider.CLAUDE;

    if (!isLLMConfigured(preference, provider)) {
      return null;
    }

    const [activeAgents, agentsErr] =
      await agentProfileDB.getActiveAgentProfiles();
    if (agentsErr || !activeAgents || activeAgents.length === 0) {
      return null;
    }

    const [allSkills] = await agentSkillDB.getEnabledAgentSkills();
    const [allMcpResult] = await mcpServerDB.getListMcpServer(1, 1000);
    const allMcpServers = allMcpResult?.data || [];

    return {
      preference,
      provider,
      activeAgents,
      allSkills: allSkills || [],
      allMcpServers,
    };
  };

  // The agent that the AI chose for this task
  getAgentId = (
    task: IAgentTask,
    context: IMatchContext,
    onAnswer: () => void,
  ): number | null => {
    const taskId = task.id!;
    const prompt = this.buildPrompt(task, context);
    const answer = this.mapAnswer.get(taskId);
    const lastAnswer = answer?.prompt === prompt ? answer : undefined;
    if (lastAnswer && Date.now() < lastAnswer.askAgainAt) {
      return lastAnswer.agentId;
    }
    if (this.isAsking) {
      return null; // one question at a time, onAnswer comes back for this task
    }

    this.isAsking = true;
    this.askAI(prompt, context)
      .then((agentId) => {
        this.mapAnswer.set(taskId, {
          prompt,
          agentId,
          askAgainAt: Infinity,
          failCount: 0,
        });
      })
      .catch((err) => {
        logEveryWhere({ message: `AgentMatcher error: ${err?.message}` });
        this.saveFailure(taskId, prompt, (lastAnswer?.failCount || 0) + 1);
      })
      .finally(() => {
        this.isAsking = false;
        onAnswer();
      });
    return null;
  };

  private saveFailure = (
    taskId: number,
    prompt: string,
    failCount: number,
  ): void => {
    const waitMs = Math.min(
      FIRST_RETRY_MS * 2 ** (failCount - 1),
      MAX_RETRY_MS,
    );
    this.mapAnswer.set(taskId, {
      prompt,
      agentId: null,
      askAgainAt: Date.now() + waitMs,
      failCount,
    });
  };

  // forgets the answers of tasks that don't wait any more
  keepAnswers = (listTaskId: (number | undefined)[]): void => {
    Array.from(this.mapAnswer.keys())
      .filter((taskId) => !listTaskId.includes(taskId))
      .forEach((taskId) => this.mapAnswer.delete(taskId));
  };

  private buildPrompt = (task: IAgentTask, context: IMatchContext): string => {
    const { activeAgents, allSkills, allMcpServers } = context;
    const payload = {
      task: {
        id: task.id,
        title: task.title,
        description: task.description || "",
      },
      agents: activeAgents.map((agent) => ({
        id: agent.id,
        name: agent.name,
        description: agent.description || "",
        tools: agent.allowedBaseTools || [],
        skills: describeByIds(agent.allowedSkillIds, allSkills),
        mcpServers: describeByIds(agent.allowedMcpServerIds, allMcpServers),
      })),
    };

    return `You are a task router. Given a task and a list of agents, return the ID of the most suitable agent.

Input:
${JSON.stringify(payload, null, 2)}

Reply with a JSON object in this exact format: { "agentId": <number> }
Use agentId 0 if no agent is suitable. Return only the JSON object, no other text.`;
  };

  private askAI = async (
    prompt: string,
    { preference, provider, activeAgents }: IMatchContext,
  ): Promise<number | null> => {
    const isCodexCLI =
      provider === LLMProvider.OPENAI && Boolean(preference.useCodexCLI);
    const model = isCodexCLI
      ? codexCliAuth.loadConfig().defaultModel
      : undefined;
    const llm = await createLLM(provider, 0, model);

    const abortController = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeoutId = setTimeout(() => {
        abortController.abort();
        reject(new Error(`no answer after ${LLM_MATCH_TIMEOUT_MS}ms`));
      }, LLM_MATCH_TIMEOUT_MS);
    });

    try {
      const result = await Promise.race([
        llm.invoke([{ role: "user", content: prompt }], {
          signal: abortController.signal,
        }),
        timeoutPromise,
      ]);
      const agentId = this.parseAgentId(this.getText(result.content));
      const isKnownAgent = activeAgents.some((agent) => agent.id === agentId);
      return isKnownAgent ? agentId : null;
    } finally {
      clearTimeout(timeoutId);
    }
  };

  // Some models put text around the JSON, for example ```json {"agentId": 5} ```
  private parseAgentId = (text: string): number => {
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    return JSON.parse(json).agentId;
  };

  private getText = (content: any): string => {
    if (Array.isArray(content)) {
      const textBlock = content.find((block: any) => block.type === "text");
      return (textBlock?.text || "").trim();
    }
    return String(content).trim();
  };
}

export const agentMatcher = new AgentMatcher();
