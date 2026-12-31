import { ipcMain } from "electron";
import { notifyTopicChanged } from "./chatTopic";
import { onIpc } from "./helpers";
import { MESSAGE } from "@/electron/constant";
import { logEveryWhere } from "@/electron/service/util";
import {
  agentChatBridge,
  OTHER_TOPIC_RUNNING_ERROR,
  type AgentRunResult,
  type AgentSession,
} from "@/electron/chatGateway/bridge";
import { ChatRole } from "@/electron/chatGateway/types";
import { AGENT_CHAT_ID, chatHistoryDB } from "@/electron/database/chatHistory";
import { chatTopicDB } from "@/electron/database/chatTopic";
import { workflowAgentBridge } from "@/electron/chatGateway/workflowAgentBridge";
import { agentSupervisor } from "@/electron/service/agentSupervisor";
import { LLMProvider } from "@/electron/type";
import type { IAttachedFileContext } from "@/electron/agentCore";
import type {
  IpcAgentCreateSessionPayload,
  IpcAgentRunPayload,
  IpcAgentStopPayload,
  IpcAgentChangeProviderPayload,
  IpcAgentGetStatusPayload,
  IpcCheckModelCapabilityPayload,
} from "@/electron/ipcTypes";
import { checkModelCapability } from "@/electron/service/modelCapability";
import { hasApiKey } from "@/electron/agentCore";
import { experienceRecorder } from "@/electron/agentCore/experienceEngine/experienceRecorder";

const CONTEXT_HEADER = "CURRENT CONTEXT (use these values";

type ParsedToolContext = {
  nodeEndpointGroupId?: number;
  encryptKey?: string;
  listCampaignProfileId?: number[];
  isAllWallet?: boolean;
  tokenAddress?: string;
  campaignId?: number;
  chainKey?: string;
  attachedFiles?: IAttachedFileContext[];
};

const parseToolContextFromInput = (input: string): ParsedToolContext => {
  try {
    const idx = input.indexOf(CONTEXT_HEADER);
    if (idx === -1) {
      return {};
    }
    const rest = input.slice(idx);
    const jsonStart = rest.indexOf("{");
    const jsonEnd = rest.lastIndexOf("}");
    if (jsonStart === -1 || jsonEnd === -1) {
      return {};
    }
    const ctx = JSON.parse(rest.slice(jsonStart, jsonEnd + 1));
    const attachedFiles: IAttachedFileContext[] | undefined = Array.isArray(
      ctx.attachedFiles,
    )
      ? ctx.attachedFiles.filter(
          (file: unknown): file is IAttachedFileContext =>
            file != null &&
            typeof file === "object" &&
            typeof (file as IAttachedFileContext).filePath === "string",
        )
      : undefined;
    return {
      nodeEndpointGroupId:
        typeof ctx.nodeEndpointGroupId === "number"
          ? ctx.nodeEndpointGroupId
          : 0,
      listCampaignProfileId: Array.isArray(ctx.listCampaignProfileId)
        ? ctx.listCampaignProfileId.filter(
            (id: unknown) => typeof id === "number",
          )
        : [],
      isAllWallet: ctx.isAllWallet === true,
      tokenAddress:
        typeof ctx.tokenAddress === "string" ? ctx.tokenAddress : "",
      campaignId: typeof ctx.campaignId === "number" ? ctx.campaignId : 0,
      chainKey: typeof ctx.chainKey === "string" ? ctx.chainKey : "",
      attachedFiles,
    };
  } catch {
    return {};
  }
};

// a run that could not start has no run id, todos or usage
type AgentAnswerResult = Pick<
  AgentRunResult,
  "output" | "steps" | "toolCalls" | "isError" | "errorMsg"
> &
  Partial<AgentRunResult>;

const getAnswerText = (result: AgentAnswerResult): string => {
  const output = result.output.trim();
  if (output) {
    return output;
  }
  const failedStep = result.steps.find((step) => !step.success);
  if (failedStep) {
    return `Error: ${failedStep.result || "An error occurred while executing the task."}`;
  }
  return "";
};

const saveUserMessage = async (
  event: Electron.IpcMainEvent,
  sessionId: string,
  session: AgentSession,
  text: string,
  context: ParsedToolContext,
): Promise<number> => {
  const { agentProfileId } = session;
  if (!agentProfileId) {
    throw new Error("The agent of this chat is missing");
  }

  if (!session.topicId) {
    const [topic, topicErr] = await chatTopicDB.createTopic(
      agentProfileId,
      text,
    );
    if (topicErr || !topic) {
      throw topicErr || new Error("Can't create the topic");
    }
    session.topicId = topic.id;
    createResponse(event, MESSAGE.DASHBOARD_AGENT_TOPIC_CREATED, {
      sessionId,
      topic,
    });
  }

  const timestamp = Date.now();
  const [message, messageErr] = await chatHistoryDB.saveMessage({
    role: ChatRole.HUMAN,
    content: text,
    timestamp,
    platformChatId: AGENT_CHAT_ID,
    agentProfileId,
    topicId: session.topicId,
  });
  if (messageErr || !message?.id) {
    throw messageErr || new Error("Can't save the message");
  }

  await chatTopicDB.updateActivity(session.topicId, timestamp, {
    chainKey: context.chainKey || "",
    nodeEndpointGroupId: context.nodeEndpointGroupId || null,
    tokenAddress: context.tokenAddress || "",
    campaignId: context.campaignId || null,
    listProfileId: context.listCampaignProfileId || [],
    isAllWallet: Boolean(context.isAllWallet),
  });
  notifyTopicChanged(agentProfileId);
  return message.id;
};

// Saved here and not by the chat page: the user can open another page before the answer is ready
const saveAgentAnswer = async (
  sessionId: string,
  result: AgentAnswerResult,
) => {
  const content = getAnswerText(result);
  const { toolCalls } = result;
  if (!content && toolCalls.length === 0) {
    return null;
  }

  const message = {
    role: ChatRole.AI,
    content,
    timestamp: Date.now(),
    toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
  };
  // no session: the agent was deleted during the run
  const session = agentChatBridge.getSession(sessionId);
  if (!session?.topicId) {
    return message;
  }

  const [savedMessage] = await chatHistoryDB.saveMessage({
    role: message.role,
    content,
    timestamp: message.timestamp,
    platformChatId: AGENT_CHAT_ID,
    agentProfileId: session.agentProfileId,
    topicId: session.topicId,
    toolCallSequence: message.toolCalls
      ? JSON.stringify(message.toolCalls)
      : null,
    runOutcome: result.isError ? "error" : null,
  });
  await chatTopicDB.updateActivity(session.topicId, message.timestamp);
  notifyTopicChanged(session.agentProfileId);
  return { ...message, id: savedMessage?.id };
};

const createResponse = (
  event: Electron.IpcMainEvent,
  channel: string,
  data: any,
) => event.reply(channel, data);

/** Debounced agent recreation — waits for toggles to settle before recreating. */
let recreateTimer: ReturnType<typeof setTimeout> | null = null;
const RECREATE_DEBOUNCE_MS = 800;

export const recreateAllAgents = () => {
  if (recreateTimer) {
    clearTimeout(recreateTimer);
  }
  recreateTimer = setTimeout(() => {
    recreateTimer = null;
    agentChatBridge.recreateAllSessions();
  }, RECREATE_DEBOUNCE_MS);
};

export const cleanupAllAgentSessions = async () => {
  await agentChatBridge.cleanupAll();
  await workflowAgentBridge.cleanupAll();
};

export const agentController = () => {
  // Pre-warm: create a session and start agent init immediately on app startup
  agentChatBridge.prewarmSession(LLMProvider.CLAUDE);

  // returns pre-warmed session if available
  onIpc<IpcAgentCreateSessionPayload>(
    MESSAGE.DASHBOARD_AGENT_CREATE_SESSION,
    MESSAGE.DASHBOARD_AGENT_CREATE_SESSION_RES,
    async (event, payload) => {
      const requestedProvider: LLMProvider =
        payload?.provider || LLMProvider.CLAUDE;
      const agentProfileId = payload?.agentProfileId ?? null;

      const { sessionId, session } = await agentChatBridge.createIpcSession(
        requestedProvider,
        agentProfileId,
        payload?.topicId || null,
      );

      const keyExists = await hasApiKey(session.provider);
      createResponse(event, MESSAGE.DASHBOARD_AGENT_CREATE_SESSION_RES, {
        data: {
          sessionId,
          agentProfileId,
          agentReady: Boolean(session.agent),
          noApiKey: !keyExists,
          ...(session.agent && {
            subAgentsCount: session.agent.subAgentsCount,
            toolsCount: session.agent.toolsCount,
            skillsCount: session.agent.skillsCount,
          }),
        },
        requestId: payload?.requestId,
      });
    },
  );

  onIpc<IpcAgentRunPayload>(
    MESSAGE.DASHBOARD_AGENT_RUN,
    MESSAGE.DASHBOARD_AGENT_RUN_RES,
    async (event, payload) => {
      const { sessionId, input, displayText, encryptKey } = payload || {};
      let result: AgentAnswerResult;

      if (agentChatBridge.isWorkingInOtherTopic(sessionId)) {
        createResponse(event, MESSAGE.DASHBOARD_AGENT_RUN_RES, {
          error: OTHER_TOPIC_RUNNING_ERROR,
          sessionId,
        });
        return;
      }

      try {
        if (!sessionId) {
          throw new Error("sessionId is required");
        }
        if (typeof input !== "string" || input.trim().length === 0) {
          throw new Error("input must not be empty");
        }

        const session = agentChatBridge.getSession(sessionId);
        if (!session) {
          throw new Error("Session not found or has expired");
        }

        session.isHandlingMessage = true;

        // Parse context from user message and inject into tools before running.
        // encryptKey is passed via a separate IPC field (never embedded in message text).
        const parsedCtx = parseToolContextFromInput(input);
        // the key of the last campaign must not be used for a new campaign
        const isNewCampaign =
          parsedCtx.campaignId !== undefined &&
          parsedCtx.campaignId !== session.toolContext.campaignId;
        if (encryptKey || isNewCampaign) {
          parsedCtx.encryptKey = encryptKey || "";
        }
        session.toolContext.update(parsedCtx);

        const messageId = await saveUserMessage(
          event,
          sessionId,
          session,
          displayText || input.split(CONTEXT_HEADER)[0].trim(),
          parsedCtx,
        );
        const runResult = await agentChatBridge.runAgent(sessionId, input, {
          messageId,
          ipcEvent: event,
          attachedFiles: parsedCtx.attachedFiles,
          rawUserMessage: input,
        });
        result = runResult;

        // Record experience non-blocking
        experienceRecorder
          .record({
            runId: runResult.runId,
            userMessage: input,
            toolCallSequence:
              runResult.steps.length > 0
                ? JSON.stringify(runResult.steps.map((step) => step.toolName))
                : null,
            todoTemplate: runResult.todoTemplate,
            isSuccess: !runResult.isError && !runResult.stopped,
            errorMsg: runResult.errorMsg,
            provider: session.provider,
          })
          .catch(() => {});
      } catch (err: any) {
        const errorMsg = err?.message || "Failed to run agent";
        logEveryWhere({
          message: `[AgentController] Run error: ${errorMsg}`,
        });
        result = {
          output: `Error: ${errorMsg}`,
          steps: [],
          toolCalls: [],
          isError: true,
          errorMsg,
        };
      }

      const message = await saveAgentAnswer(sessionId, result);
      const session = agentChatBridge.getSession(sessionId);
      if (session) {
        session.isHandlingMessage = false;
      }
      createResponse(event, MESSAGE.DASHBOARD_AGENT_RUN_RES, {
        data: {
          message,
          output: result.output,
          steps: result.steps,
          turnUsage: result.turnUsage,
        },
        sessionId,
      });
    },
  );

  onIpc(
    MESSAGE.GET_AGENT_SUPERVISOR_STATE,
    MESSAGE.GET_AGENT_SUPERVISOR_STATE_RES,
    async (event) => {
      event.reply(MESSAGE.GET_AGENT_SUPERVISOR_STATE_RES, {
        data: agentSupervisor.getState(),
      });
    },
  );

  // stop the running agent
  onIpc<IpcAgentStopPayload>(
    MESSAGE.DASHBOARD_AGENT_STOP,
    MESSAGE.DASHBOARD_AGENT_STOP_RES,
    async (event, payload) => {
      const { sessionId } = payload || {};
      if (sessionId) {
        agentChatBridge.stopAgent(sessionId);
      }
      createResponse(event, MESSAGE.DASHBOARD_AGENT_STOP_RES, {
        data: { sessionId },
      });
    },
  );

  // cleanup old agent, recreate with new provider
  onIpc<IpcAgentChangeProviderPayload>(
    MESSAGE.DASHBOARD_AGENT_CHANGE_PROVIDER,
    MESSAGE.DASHBOARD_AGENT_CHANGE_PROVIDER_RES,
    async (event, payload) => {
      const { sessionId, provider } = payload || {};
      if (!sessionId) {
        throw new Error("sessionId is required");
      }
      if (!provider) {
        throw new Error("provider is required");
      }
      await agentChatBridge.changeProvider(sessionId, provider);
      createResponse(event, MESSAGE.DASHBOARD_AGENT_CHANGE_PROVIDER_RES, {
        data: { sessionId, provider },
      });
    },
  );

  // renderer polls this when agentReady is false
  onIpc<IpcAgentGetStatusPayload>(
    MESSAGE.DASHBOARD_AGENT_GET_STATUS,
    MESSAGE.DASHBOARD_AGENT_GET_STATUS_RES,
    async (event, payload) => {
      const { sessionId } = payload || {};
      const session = sessionId
        ? await agentChatBridge.getStatus(sessionId)
        : null;

      createResponse(event, MESSAGE.DASHBOARD_AGENT_GET_STATUS_RES, {
        data: {
          sessionId,
          ready: !!session?.agent,
          isRunning: Boolean(sessionId && agentChatBridge.isRunning(sessionId)),
          waitingPlan: sessionId && agentChatBridge.getWaitingPlan(sessionId),
          ...(session?.agent && {
            subAgentsCount: session.agent.subAgentsCount,
            toolsCount: session.agent.toolsCount,
            skillsCount: session.agent.skillsCount,
          }),
        },
      });
    },
  );

  onIpc<IpcCheckModelCapabilityPayload>(
    MESSAGE.CHECK_MODEL_CAPABILITY,
    MESSAGE.CHECK_MODEL_CAPABILITY_RES,
    async (event, payload) => {
      const { modelName, provider, requestId } = payload || {};
      const capability = await checkModelCapability(modelName || "", provider);
      event.reply(MESSAGE.CHECK_MODEL_CAPABILITY_RES, {
        data: capability,
        requestId,
      });
    },
  );

  onIpc(
    MESSAGE.DASHBOARD_AGENT_GET_MAIN_SYSTEM_PROMPT,
    MESSAGE.DASHBOARD_AGENT_GET_MAIN_SYSTEM_PROMPT_RES,
    async (event) => {
      const systemPrompt = agentChatBridge.getMainAgentSystemPrompt();
      createResponse(
        event,
        MESSAGE.DASHBOARD_AGENT_GET_MAIN_SYSTEM_PROMPT_RES,
        {
          data: { systemPrompt },
        },
      );
    },
  );

  ipcMain.on(
    MESSAGE.DASHBOARD_AGENT_PLAN_APPROVAL,
    (_event, payload: { sessionId: string; approved: boolean }) => {
      const { sessionId, approved } = payload || {};
      agentChatBridge.answerPlan(sessionId, approved === true);
    },
  );
};
