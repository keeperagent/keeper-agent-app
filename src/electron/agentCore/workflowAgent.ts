// createWorkflowAgent: the agent that builds and edits workflows, it gets no swap/transfer/run/code tools and no sub-agents.
import type { StructuredToolInterface } from "@langchain/core/tools";
import path from "path";
import fs from "fs-extra";
import { agentProfileDB } from "@/electron/database/agentProfile";
import {
  getSkillRootDir,
  getWorkspaceDir,
  getMemoryDir,
} from "@/electron/service/agentSkill";
import { type BrowserEvent, LLMProvider } from "@/electron/type";
import { workflowDB } from "@/electron/database/workflow";
import type { WorkflowAgentSession } from "@/electron/workflowAgent/session";
import { WorkflowBuildState } from "@/electron/workflowAgent/buildSteps/buildState";
import type { BuildContext } from "@/electron/workflowAgent/buildSteps/steps";
import type { ProposalPayload } from "@/electron/workflowAgent/proposal";
import {
  PendingInteractions,
  type InteractionRequest,
} from "@/electron/workflowAgent/interaction/pendingInteractions";
import {
  buildWorkflowAgentPrompt,
  type PromptSkill,
} from "@/electron/workflowAgent/prompt/buildWorkflowAgentPrompt";
import {
  BUILT_IN_SKILLS,
  getSkillBody,
  parseSkillFrontmatter,
} from "@/electron/workflowAgent/skills/builtInSkills";
import { loadValidationContext } from "@/electron/workflowAgent/service/validationContext";
import type { ValidationContext } from "@/electron/workflowAgent/validator";
import { createLLM } from "./llm";
import {
  buildAgentBackend,
  buildSkillsBackend,
  createDeepAgent,
  ensureAgentMemoryFile,
  MEMORY_TEMPLATE,
} from "./agentBuilder";
import { sanitizeMemoryContent } from "./memorySanitizer";
import { getAgentMemoryFile } from "./memoryFile";
import { createWorkflowBuilderReadTools } from "./baseTool/workflowBuilder";
import { createWorkflowBuilderBuildTools } from "./baseTool/workflowBuilder/buildTools";
import {
  closeBrowserSession,
  createBrowserTools,
} from "./baseTool/workflowBuilder/browserTools";
import { explorationSessionManager } from "@/electron/workflowAgent/exploration/sessionManager";
import { createWorkflowToolAccessMiddleware } from "./middleware/workflowToolAccess";

export type CreateWorkflowAgentOptions = {
  session: WorkflowAgentSession;
  sendInteraction: (request: InteractionRequest) => void;
  sendProposal: (proposal: ProposalPayload) => void;
  sendBrowserEvent?: (event: BrowserEvent) => void;
  signal?: AbortSignal;
};

export type WorkflowAgentRun = {
  agent: any;
  interactions: PendingInteractions;
  // closes the exploration browser if the turn left one open
  cleanup: () => Promise<void>;
};

type LoadedSkills = { always: PromptSkill[]; onDemandFolders: Set<string> };

// built-in wfa-* skills: always-on ones go into the prompt, the rest are read
// on demand through /skills/
const getWorkflowAgentSkills = (): LoadedSkills => {
  const loaded: LoadedSkills = { always: [], onDemandFolders: new Set() };
  BUILT_IN_SKILLS.forEach(({ folderName, content }) => {
    const { name, load } = parseSkillFrontmatter(content);
    if (load === "always") {
      loaded.always.push({
        name: name || folderName,
        body: getSkillBody(content),
      });
    } else {
      loaded.onDemandFolders.add(folderName);
    }
  });
  return loaded;
};

const loadWorkflowVariableNames = async (
  workflowId?: number,
): Promise<string[]> => {
  if (!workflowId) {
    return [];
  }
  const [workflow] = await workflowDB.getOneWorkflow(workflowId);
  return (workflow?.listVariable || [])
    .map((variable) => variable?.variable)
    .filter((name) => Boolean(name));
};

const loadWorkflowAgentMemory = async (
  profile?: { id?: number | null } | null,
): Promise<string> => {
  if (!profile?.id) {
    return "";
  }
  try {
    const memoryFile = getAgentMemoryFile(profile);
    await ensureAgentMemoryFile(memoryFile);
    const content = await fs.readFile(
      path.join(getMemoryDir(), memoryFile),
      "utf-8",
    );
    if (!content.trim() || content.trim() === MEMORY_TEMPLATE.trim()) {
      return "";
    }
    return sanitizeMemoryContent(content);
  } catch {
    return "";
  }
};

export const getWorkflowAgentSystemPrompt = async (): Promise<string> => {
  const profile = await agentProfileDB.getWorkflowAgentProfile();
  const skills = getWorkflowAgentSkills();
  const memory = await loadWorkflowAgentMemory(profile);
  return buildWorkflowAgentPrompt({
    isCanvasEmpty: true,
    alwaysSkills: skills.always,
    extraInstructions: profile?.systemPrompt || "",
    memory,
  });
};

export const createWorkflowAgent = async (
  options: CreateWorkflowAgentOptions,
): Promise<WorkflowAgentRun> => {
  const { session } = options;
  const profile = await agentProfileDB.getWorkflowAgentProfile();
  const provider = (profile?.llmProvider as LLMProvider) || LLMProvider.CLAUDE;
  const skills = getWorkflowAgentSkills();
  const [llm, workflowVariables, memory] = await Promise.all([
    createLLM(provider, 0, profile?.llmModel || undefined),
    loadWorkflowVariableNames(session.workflowId),
    loadWorkflowAgentMemory(profile),
  ]);

  const state = new WorkflowBuildState(session.isCanvasEmpty);
  const interactions = new PendingInteractions(options.sendInteraction);

  let validationContextPromise: Promise<ValidationContext> | null = null;
  const buildContext: BuildContext = {
    getValidationContext: () => {
      if (!validationContextPromise) {
        validationContextPromise = loadValidationContext(session);
      }
      return validationContextPromise;
    },
    getCanvas: session.getCanvas,
    workflowVariables,
  };

  const tools: StructuredToolInterface[] = [
    ...createWorkflowBuilderReadTools(session),
    ...createWorkflowBuilderBuildTools({
      state,
      interactions,
      buildContext,
      sendProposal: options.sendProposal,
      signal: options.signal,
    }),
  ];
  const browserRuntime = {
    state,
    manager: explorationSessionManager,
    requestText: session.requestText || "",
    sendBrowserEvent: options.sendBrowserEvent,
    signal: options.signal,
  };
  tools.push(...createBrowserTools(browserRuntime));

  const systemPrompt = buildWorkflowAgentPrompt({
    isCanvasEmpty: session.isCanvasEmpty,
    alwaysSkills: skills.always,
    extraInstructions: profile?.systemPrompt || "",
    memory,
  });

  const agent = createDeepAgent({
    model: llm,
    systemPrompt,
    backend: buildAgentBackend(
      getWorkspaceDir(),
      getMemoryDir(),
      buildSkillsBackend(getSkillRootDir(), skills.onDemandFolders),
    ),
    tools: tools as any,
    skills: ["/skills/"],
    subagents: [],
    checkpointer: false,
    middleware: [createWorkflowToolAccessMiddleware(state, options.signal)],
  });

  return {
    agent,
    interactions,
    cleanup: () => closeBrowserSession(browserRuntime),
  };
};
