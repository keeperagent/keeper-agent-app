import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import {
  createMainAgent,
  createAgentFromProfile,
  createLLM,
} from "@/electron/agentCore";
import { ToolContext } from "@/electron/agentCore/toolContext";
import { agentProfileDB } from "@/electron/database/agentProfile";
import { pipelineStepDB } from "@/electron/database/pipelineStep";
import { preferenceService } from "@/electron/service/preference";
import { telegramBotService } from "@/electron/chatGateway/adapters/telegram";
import { logEveryWhere } from "@/electron/service/util";
import { agentSupervisor } from "@/electron/service/agentSupervisor";
import {
  executionHistoryService,
  type IToolCallEntry,
} from "@/electron/service/executionHistoryService";
import { normalizeAgentMessageContent } from "@/service/agentMessageContent";
import { notifyStepFailure } from "./util";
import type { IStepRunResult } from "./stepExecutor";
import {
  LLMProvider,
  StepType,
  StepConditionType,
  AgentScheduleStatus,
  AgentRunType,
  type IPipelineStep,
} from "@/electron/type";

type IAgentRun = {
  result: string;
  toolCalls: IToolCallEntry[];
};

const toStepInput = (job: IPipelineStep) => ({
  pipelineStepId: job.id,
  stepType: StepType.AGENT,
  campaignId: job.campaignId || undefined,
});

export const scheduledAgentRunKey = (pipelineExecutionId: number) =>
  `${AgentRunType.SCHEDULED_AGENT}:${pipelineExecutionId}`;

export const runAgentStep = async (
  pipelineExecutionId: number,
  containerName: string,
  job: IPipelineStep,
  previousResult: IStepRunResult | null,
  previousOutputsText = "",
  encryptKeyOverride?: string,
): Promise<IStepRunResult> => {
  const shouldSkip = await evaluateCondition(job, previousResult);
  if (shouldSkip) {
    const step = await executionHistoryService.skipStep(
      pipelineExecutionId,
      toStepInput(job),
      "Condition evaluated to skip",
    );
    return { status: AgentScheduleStatus.SKIPPED, step };
  }

  const runningStep = await executionHistoryService.startStep(
    pipelineExecutionId,
    toStepInput(job),
  );

  let runSignal: AbortSignal | null = null;
  try {
    const run = await agentSupervisor.start({
      type: AgentRunType.SCHEDULED_AGENT,
      key: scheduledAgentRunKey(pipelineExecutionId),
      execute: (runContext) => {
        runSignal = runContext.signal;
        return invokeAgent(
          job,
          previousResult,
          previousOutputsText,
          encryptKeyOverride,
          runContext.signal,
        );
      },
    });
    const step = runningStep?.id
      ? await executionHistoryService.finishStep(
          pipelineExecutionId,
          runningStep.id,
          {
            status: AgentScheduleStatus.SUCCESS,
            result: run.result,
            toolCalls: run.toolCalls,
          },
        )
      : null;
    return { status: AgentScheduleStatus.SUCCESS, step, result: run.result };
  } catch (err: any) {
    if ((runSignal as AbortSignal | null)?.aborted) {
      const step = runningStep?.id
        ? await executionHistoryService.finishStep(
            pipelineExecutionId,
            runningStep.id,
            {
              status: AgentScheduleStatus.INTERRUPTED,
              errorMessage: "Stopped by the user",
            },
          )
        : null;
      return { status: AgentScheduleStatus.INTERRUPTED, step };
    }
    const step = runningStep?.id
      ? await executionHistoryService.finishStep(
          pipelineExecutionId,
          runningStep.id,
          {
            status: AgentScheduleStatus.ERROR,
            errorMessage: err?.message,
          },
        )
      : null;
    await notifyStepFailure(containerName, job, err?.message);
    return { status: AgentScheduleStatus.ERROR, step };
  }
};

const extractToolCalls = (listMessage: any[]): IToolCallEntry[] => {
  const mapToolCall = new Map<string, IToolCallEntry>();
  for (const message of listMessage || []) {
    for (const toolCall of message?.tool_calls || []) {
      const runId = toolCall?.id || `${mapToolCall.size}`;
      mapToolCall.set(runId, {
        runId,
        toolName: toolCall?.name || "",
        input: toolCall?.args || {},
        state: "running",
      });
    }
    const resultOfRunId = message?.tool_call_id;
    const entry = resultOfRunId ? mapToolCall.get(resultOfRunId) : undefined;
    if (entry) {
      entry.result = normalizeAgentMessageContent(message?.content);
      entry.state = message?.status === "error" ? "error" : "done";
    }
  }
  return [...mapToolCall.values()];
};

const invokeAgent = async (
  job: IPipelineStep,
  previousResultOfStep: IStepRunResult | null,
  previousOutputsText = "",
  encryptKeyOverride?: string,
  signal?: AbortSignal,
): Promise<IAgentRun> => {
  const memoryFile = job.memoryFileKey
    ? `AGENT_${job.memoryFileKey}.md`
    : `AGENT_STEP_${job.id}.md`;

  const toolContext = new ToolContext();
  toolContext.update({ autoApprove: true });

  if (encryptKeyOverride !== undefined) {
    if (encryptKeyOverride) {
      toolContext.update({ encryptKey: encryptKeyOverride });
    }
  } else if (job.hasEncryptKey) {
    try {
      const [agentEncryptKey, agentEncryptKeyErr] =
        await pipelineStepDB.getEncryptKey(job.id!);
      if (agentEncryptKeyErr) {
        logEveryWhere({
          message: `agentJobRunner: failed to get encryptKey for job ${job.id}: ${agentEncryptKeyErr?.message}`,
        });
      } else if (agentEncryptKey) {
        toolContext.update({ encryptKey: agentEncryptKey });
      }
    } catch (err: any) {
      logEveryWhere({
        message: `agentJobRunner: failed to get encryptKey for job ${job.id}: ${err?.message}`,
      });
    }
  }

  if (job.toolContextJson) {
    try {
      const ctx = JSON.parse(job.toolContextJson);
      if (ctx.nodeEndpointGroupId) {
        toolContext.update({ nodeEndpointGroupId: ctx.nodeEndpointGroupId });
      }
    } catch {
      logEveryWhere({
        message: `agentJobRunner: failed to parse toolContextJson for job ${job.id}`,
      });
    }
  }

  const [preference] = await preferenceService.getOnePreference();

  // If the job has agentProfileId, run it using that agent profile's config
  let agentCreator: { agent: any; cleanup: () => Promise<void> };
  if (job.agentProfileId) {
    const [profile] = await agentProfileDB.getOneAgentProfile(
      job.agentProfileId,
    );
    if (!profile) {
      throw new Error(
        `AgentProfile #${job.agentProfileId} not found for job ${job.id}`,
      );
    }
    if (profile.isMainAgent) {
      agentCreator = await createMainAgent({
        provider: job.llmProvider as LLMProvider,
        toolContext,
        memoryFile,
      });
    } else {
      agentCreator = await createAgentFromProfile({
        profile,
        toolContext,
      });
    }
  } else {
    agentCreator = await createMainAgent({
      provider: job.llmProvider as LLMProvider,
      toolContext,
      memoryFile,
    });
  }

  const { agent, cleanup } = agentCreator;

  try {
    let prompt = job.prompt || "";

    if (
      job.useOutputFromPrev &&
      (previousResultOfStep?.result || previousOutputsText)
    ) {
      let previousResult = previousResultOfStep?.result || "";
      if (previousOutputsText) {
        previousResult += `\n\n[Workflow outputs]\n${previousOutputsText}`;
      }
      prompt = `[Previous task result]\n${previousResult.trim()}\n\n[Your task]\n${prompt}`;
    }

    const notifyInstruction = buildNotifyInstruction(job, preference);
    if (notifyInstruction) {
      prompt = `${prompt}\n\n${notifyInstruction}`;
    }

    const config = {
      configurable: { thread_id: `step_${job.id}` },
      signal,
    };
    const response = await (agent as any).invoke(
      { messages: [new HumanMessage(prompt)] },
      config,
    );

    const lastMessage = response?.messages?.[response.messages.length - 1];
    const rawResult = normalizeAgentMessageContent(lastMessage?.content);
    return {
      result: await sendNotificationIfNeeded(job, preference, rawResult),
      toolCalls: extractToolCalls(response?.messages || []),
    };
  } finally {
    await cleanup();
  }
};

const buildNotifyInstruction = (
  job: IPipelineStep,
  preference: any,
): string => {
  if (!job.notifyPlatform) {
    return "";
  }

  const chatId = preference?.chatIdTelegram?.toString() || "";
  const botToken = preference?.botTokenTelegram || "";

  if (!chatId || !botToken) {
    return "";
  }

  if (job.notifyOnlyIfAgentSays) {
    return `If your analysis warrants a notification, end your response with [NOTIFY] on its own line. If there is nothing significant to report, end with [NO_NOTIFY].`;
  }

  return "";
};

const sendNotificationIfNeeded = async (
  job: IPipelineStep,
  preference: any,
  result: string,
): Promise<string> => {
  if (!job.notifyPlatform) {
    return result;
  }

  const chatId = preference?.chatIdTelegram?.toString() || "";
  const botToken = preference?.botTokenTelegram || "";

  if (!chatId || !botToken) {
    return result;
  }

  let shouldNotify = false;
  let cleanedResult = result;

  if (job.notifyOnlyIfAgentSays) {
    if (/\[NOTIFY\]/i.test(result)) {
      shouldNotify = true;
    }
    cleanedResult = result.replace(/\[(NO_)?NOTIFY\]\s*/gi, "").trim();
  } else {
    shouldNotify = true;
  }

  if (shouldNotify) {
    try {
      await telegramBotService.sendMessage(botToken, cleanedResult, chatId);
    } catch (err: any) {
      logEveryWhere({
        message: `agentJobRunner.sendNotificationIfNeeded() error: ${err?.message}`,
      });
    }
  }

  return cleanedResult;
};

const evaluateCondition = async (
  job: IPipelineStep,
  previousResult: IStepRunResult | null,
): Promise<boolean> => {
  const conditionType = job.conditionType || StepConditionType.NONE;

  if (conditionType === StepConditionType.NONE) {
    return false;
  }

  if (conditionType === StepConditionType.SKIP_IF_PREV_FAILED) {
    // the first step has nothing before it to fail
    if (!previousResult) {
      return false;
    }
    return previousResult.status !== AgentScheduleStatus.SUCCESS;
  }

  if (conditionType === StepConditionType.LLM) {
    if (!previousResult?.result || !job.conditionPrompt) {
      return false;
    }
    return evaluateLlmCondition(
      job.conditionPrompt,
      previousResult.result,
      (job.llmProvider as LLMProvider) || LLMProvider.CLAUDE,
    );
  }

  return false;
};

const evaluateLlmCondition = async (
  conditionPrompt: string,
  prevResult: string,
  provider: LLMProvider,
): Promise<boolean> => {
  try {
    const llm = await createLLM(provider, 0);
    const response = await llm.invoke([
      new SystemMessage(
        "You are a condition evaluator. Answer only YES or NO. Do not add any other text.",
      ),
      new HumanMessage(
        `Previous result:\n${prevResult}\n\nCondition: ${conditionPrompt}\n\nShould the next task run? Answer YES or NO.`,
      ),
    ]);
    const answer =
      typeof response.content === "string"
        ? response.content.trim().toUpperCase()
        : "";
    return !answer.startsWith("YES");
  } catch (err: any) {
    logEveryWhere({
      message: `agentJobRunner: LLM condition eval error: ${err?.message}`,
    });
    return false;
  }
};
