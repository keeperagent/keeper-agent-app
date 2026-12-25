// Workflow Agent bridge: runs one build turn for an editor
// session, streams text and tool progress, relays ask_user / submit_plan to
// the editor and their answers back, and sends the proposal
import type { IpcMainEvent } from "electron";
import _ from "lodash";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { redactSecrets } from "@/electron/service/secretGuard";
import { MESSAGE } from "@/electron/constant";
import { logEveryWhere } from "@/electron/service/util";
import { agentSupervisor } from "@/electron/service/agentSupervisor";
import { getAgentMemoryFile } from "@/electron/agentCore/memoryFile";
import {
  consumeAgentStream,
  extractUsageFromMeta,
  isErrorResult,
  mergeTurnUsage,
  normalizeLlmErrorMessage,
  truncateToolResult,
} from "@/electron/agentCore/utils";
import { createLLM } from "@/electron/agentCore/llm";
import { createWorkflowAgent } from "@/electron/agentCore/workflowAgent";
import { agentProfileDB } from "@/electron/database/agentProfile";
import {
  chatHistoryDB,
  getWorkflowAgentChatId,
} from "@/electron/database/chatHistory";
import {
  AgentRunType,
  AgentStopReason,
  LLMProvider,
  type ToolCallState,
  ToolCallStateStatus,
  type TurnUsage,
} from "@/electron/type";
import type { IpcWorkflowAgentRunPayload } from "@/electron/ipcTypes";
import type {
  InteractionRequest,
  PendingInteractions,
} from "@/electron/workflowAgent/interaction/pendingInteractions";
import { getInteractionMessages } from "@/electron/workflowAgent/interaction/interactionMessages";
import {
  checkCanvasEmpty,
  type WorkflowAgentSession,
  type WorkflowCanvas,
} from "@/electron/workflowAgent/session";
import { ChatPlatform, ChatRole } from "@/electron/chatGateway/types";
import { extractMemoryFromConversation } from "@/electron/chatGateway/memoryExtraction";

export type SavedWorkflowAgentMessage = {
  id?: number;
  role: ChatRole;
  text: string;
  isError?: boolean;
  isStopped?: boolean;
  timestamp?: number;
  toolCalls?: ToolCallState[];
};

const getReplyText = (
  output: string,
  pendingText: string,
  turnToolCalls: ToolCallState[],
): string => {
  if (turnToolCalls.length === 0) {
    return output;
  }
  return pendingText.trim();
};

const getRunOutcome = (message: SavedWorkflowAgentMessage): string | null => {
  if (message.isError) {
    return ERROR_OUTCOME;
  }
  if (message.isStopped) {
    return STOPPED_OUTCOME;
  }
  return null;
};

const parseToolCalls = (raw?: string | null): ToolCallState[] => {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const ERROR_OUTCOME = "error";
const STOPPED_OUTCOME = "stopped";
const QUESTION_OUTCOME = "question";

const MAX_HISTORY_MESSAGES = 50;
const DEFAULT_PAGE_SIZE = 20;
const RECURSION_LIMIT = 150;
const MAX_TOOL_RESULT_CHARS = 4000;

const isFailedToolResult = (result: string): boolean => {
  if (isErrorResult(result)) {
    return true;
  }
  try {
    const parsed = JSON.parse(result);
    return Boolean(parsed?.error) || (parsed?.ok === false && !parsed?.skipped);
  } catch {
    return false;
  }
};

type HistoryMessage = HumanMessage | AIMessage;

const keepRecentMessages = (history: HistoryMessage[]): HistoryMessage[] =>
  _.dropWhile(
    history.slice(-MAX_HISTORY_MESSAGES),
    (message) => message instanceof AIMessage,
  );

export type WorkflowAgentRunResult = {
  output: string;
  stopped?: boolean;
  isError?: boolean;
};

// what was said while a turn runs: the agent's question or plan, and the text
// the user typed
type MidTurnMessage = {
  role: ChatRole;
  content: string;
  timestamp: number;
  runOutcome: string | null;
};

type EditorSession = {
  history: HistoryMessage[];
  workflowId?: number;
  // how many of the last history messages are not in the memory file yet
  unlearnedCount: number;
  canvas: WorkflowCanvas | null;
  interactions?: PendingInteractions;
  // the question or plan waiting for an answer
  openInteraction?: InteractionRequest;
  midTurnMessages: MidTurnMessage[];
  // the live run's supervisor handle, while a turn runs
  setWaitingForUser?: (isWaiting: boolean) => void;
  cleanup?: () => Promise<void>;
};

class WorkflowAgentBridge {
  private sessions = new Map<string, EditorSession>();

  private getSession = (sessionId: string): EditorSession => {
    let session = this.sessions.get(sessionId);
    if (!session) {
      session = {
        history: [],
        unlearnedCount: 0,
        canvas: null,
        midTurnMessages: [],
      };
      this.sessions.set(sessionId, session);
    }
    return session;
  };

  private ensureLoaded = async (
    editorSession: EditorSession,
    workflowId: number,
  ): Promise<void> => {
    if (editorSession.workflowId === workflowId) {
      return;
    }
    editorSession.workflowId = workflowId;
    const [rows] = await chatHistoryDB.getRecentMessages(
      MAX_HISTORY_MESSAGES * 2,
      ChatPlatform.KEEPER,
      getWorkflowAgentChatId(workflowId),
    );
    const history: HistoryMessage[] = [];
    let turnStart = 0;
    rows.forEach((row, index) => {
      if (row.runOutcome === ERROR_OUTCOME) {
        history.length = turnStart;
        return;
      }
      if (row.role === ChatRole.HUMAN) {
        if (rows[index - 1]?.runOutcome !== QUESTION_OUTCOME) {
          turnStart = history.length;
        }
        history.push(new HumanMessage(row.content));
        return;
      }
      if (row.content) {
        history.push(new AIMessage(row.content));
      }
    });

    editorSession.history = keepRecentMessages(history);
  };

  private addToHistory = (
    editorSession: EditorSession,
    userText: string,
    reply: string,
  ): void => {
    const midTurnMessages = editorSession.midTurnMessages.map((message) => {
      if (message.role === ChatRole.HUMAN) {
        return new HumanMessage(message.content);
      }
      return new AIMessage(message.content);
    });
    const newMessages = [
      new HumanMessage(userText),
      ...midTurnMessages,
      new AIMessage(reply || "(no reply)"),
    ];
    editorSession.history = keepRecentMessages([
      ...editorSession.history,
      ...newMessages,
    ]);
    editorSession.unlearnedCount += newMessages.length;
    if (editorSession.unlearnedCount >= MAX_HISTORY_MESSAGES) {
      this.learnFromSession(editorSession).catch(() => {});
    }
  };

  private finishTurn = async (
    editorSession: EditorSession,
    userText: string,
    sentAt: number,
    result: WorkflowAgentRunResult,
    turnToolCalls: ToolCallState[],
  ): Promise<WorkflowAgentRunResult> => {
    const repliedAt = Math.max(Date.now(), sentAt + 1);
    const toolCalls = turnToolCalls.map((toolCall) => {
      if (toolCall.state !== ToolCallStateStatus.RUNNING) {
        return toolCall;
      }
      return {
        ...toolCall,
        state: ToolCallStateStatus.DONE,
        endedAt: toolCall.endedAt || repliedAt,
      };
    });

    let agentMessage: SavedWorkflowAgentMessage | null = null;
    if (result.output || toolCalls.length > 0) {
      agentMessage = {
        role: ChatRole.AI,
        text: result.output || "",
        isError: Boolean(result.isError),
        isStopped: Boolean(result.stopped),
        timestamp: repliedAt,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      };
    }
    if (!editorSession.workflowId) {
      return result;
    }

    const workflowAgent = await agentProfileDB.getWorkflowAgentProfile();
    const baseRow = {
      platformId: ChatPlatform.KEEPER,
      platformChatId: getWorkflowAgentChatId(editorSession.workflowId),
      agentProfileId: workflowAgent?.id || null,
    };
    await chatHistoryDB.saveMessage({
      ...baseRow,
      role: ChatRole.HUMAN,
      content: userText,
      timestamp: sentAt,
    });

    for (const message of editorSession.midTurnMessages) {
      await chatHistoryDB.saveMessage({ ...baseRow, ...message });
    }
    if (agentMessage) {
      await chatHistoryDB.saveMessage({
        ...baseRow,
        role: ChatRole.AI,
        content: agentMessage.text,
        timestamp: repliedAt,
        runOutcome: getRunOutcome(agentMessage),
        toolCallSequence: agentMessage.toolCalls
          ? JSON.stringify(agentMessage.toolCalls)
          : null,
      });
    }

    return result;
  };

  private learnFromSession = async (
    editorSession: EditorSession,
  ): Promise<void> => {
    if (editorSession.unlearnedCount === 0) {
      return;
    }
    const messages = editorSession.history
      .slice(-editorSession.unlearnedCount)
      .map((message) => ({
        role: message instanceof HumanMessage ? ChatRole.HUMAN : ChatRole.AI,
        content: String(message.content),
      }));
    editorSession.unlearnedCount = 0;

    try {
      const workflowAgent = await agentProfileDB.getWorkflowAgentProfile();
      if (!workflowAgent?.id) {
        return;
      }
      await extractMemoryFromConversation(
        (workflowAgent.llmProvider as LLMProvider) || LLMProvider.CLAUDE,
        messages,
        getAgentMemoryFile(workflowAgent),
      );
    } catch (err: any) {
      logEveryWhere({
        message: `[WorkflowAgentBridge] memory learning error: ${err?.message}`,
      });
    }
  };

  cleanupAll = async (): Promise<void> => {
    const openSessions = [...this.sessions.values()];
    for (const editorSession of openSessions) {
      await this.learnFromSession(editorSession);
    }
  };

  loadConversation = async (
    sessionId: string,
    workflowId: number,
    before?: { timestamp: number; id: number } | null,
    limit?: number,
  ): Promise<{ messages: SavedWorkflowAgentMessage[]; hasMore: boolean }> => {
    const pageSize = limit || DEFAULT_PAGE_SIZE;
    if (!before) {
      await this.ensureLoaded(this.getSession(sessionId), workflowId);
    }
    // one extra row tells whether older messages exist
    const [rows] = await chatHistoryDB.getRecentMessages(
      pageSize + 1,
      ChatPlatform.KEEPER,
      getWorkflowAgentChatId(workflowId),
      undefined,
      before || null,
    );
    const hasMore = rows.length > pageSize;
    const pageRows = hasMore ? rows.slice(rows.length - pageSize) : rows;
    const messages = pageRows.map((row): SavedWorkflowAgentMessage => {
      const toolCalls = parseToolCalls(row.toolCallSequence);
      return {
        id: row.id,
        role: row.role,
        text: row.content,
        isError: row.runOutcome === ERROR_OUTCOME,
        isStopped: row.runOutcome === STOPPED_OUTCOME,
        timestamp: row.timestamp,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      };
    });

    return { messages, hasMore };
  };

  // the renderer disables Build when no model is configured
  checkReady = async (): Promise<{ modelReady: boolean; reason?: string }> => {
    try {
      const profile = await agentProfileDB.getWorkflowAgentProfile();
      await createLLM(
        (profile?.llmProvider as LLMProvider) || LLMProvider.CLAUDE,
        0,
        profile?.llmModel || undefined,
      );
      return { modelReady: true };
    } catch (err: any) {
      return {
        modelReady: false,
        reason: err?.message || "No model configured",
      };
    }
  };

  // the run key in agentSupervisor: one build at a time per editor session
  private runKey = (sessionId: string) =>
    `${AgentRunType.WORKFLOW_AGENT}:${sessionId}`;

  run = async (
    payload: IpcWorkflowAgentRunPayload,
    ipcEvent: IpcMainEvent,
  ): Promise<WorkflowAgentRunResult> => {
    const { sessionId } = payload;
    const editorSession = this.getSession(sessionId);
    const runKey = this.runKey(sessionId);
    if (agentSupervisor.isKeyReserved(runKey)) {
      return {
        output: "A build is already running for this workflow.",
        isError: true,
      };
    }

    return agentSupervisor.start({
      type: AgentRunType.WORKFLOW_AGENT,
      key: runKey,
      execute: async (runContext) => {
        editorSession.setWaitingForUser = runContext.setWaitingForUser;
        editorSession.midTurnMessages = [];
        // any stop (user, shutdown) cancels the questions still open
        runContext.onStop(() => {
          editorSession.interactions?.cancelAll("Stopped by the user.");
        });

        if (payload.canvas !== undefined) {
          editorSession.canvas = payload.canvas as WorkflowCanvas | null;
        }
        if (payload.workflowId) {
          await this.ensureLoaded(editorSession, payload.workflowId);
        }

        // secrets pasted in the prompt never reach the model (or the saved conversation)
        const { text: redactedInput } = redactSecrets(
          (payload.input || "").trim(),
        );
        const sentAt = Date.now();
        const turnToolCalls: ToolCallState[] = [];

        const session: WorkflowAgentSession = {
          isCanvasEmpty: checkCanvasEmpty(editorSession.canvas?.nodes || []),
          workflowId: payload.workflowId,
          campaignId: payload.campaignId,
          selectedNodeIds: payload.selectedNodeIds || [],
          referenceWorkflowIds: payload.referenceWorkflowIds || [],
          referenceGroupIds: payload.referenceGroupIds || [],
          getCanvas: () => editorSession.canvas,
          requestText: [
            ...editorSession.history
              .filter((message) => message instanceof HumanMessage)
              .map((message) => String(message.content)),
            payload.input || "",
          ].join("\n"),
        };

        let output = "";
        let pendingText = "";
        let turnUsage: TurnUsage = null;
        try {
          const { agent, interactions, cleanup } = await createWorkflowAgent({
            session,
            signal: runContext.signal,
            sendInteraction: (request) => {
              // a question is open: waiting on the user is not "busy"
              runContext.setWaitingForUser(true);
              editorSession.openInteraction = request;
              ipcEvent.reply(MESSAGE.WORKFLOW_AGENT_INTERACTION, {
                sessionId,
                ...request,
              });
            },
            sendProposal: (proposal) => {
              ipcEvent.reply(MESSAGE.WORKFLOW_AGENT_PROPOSAL, {
                sessionId,
                proposal,
              });
            },
            sendBrowserEvent: (event) => {
              ipcEvent.reply(MESSAGE.WORKFLOW_AGENT_BROWSER_EVENT, {
                sessionId,
                event,
              });
            },
          });
          editorSession.interactions = interactions;
          editorSession.cleanup = cleanup;

          const messages = [
            ...editorSession.history,
            new HumanMessage(redactedInput),
          ];

          const eventStream = agent.streamEvents(
            { messages },
            {
              version: "v2",
              recursionLimit: RECURSION_LIMIT,
              signal: runContext.signal,
            },
          );

          const completeToolCall = (
            toolName: string,
            runId: string,
            result: string,
            isFailed: boolean,
          ) => {
            const shortResult = truncateToolResult(
              result,
              MAX_TOOL_RESULT_CHARS,
            );
            const state = isFailed
              ? ToolCallStateStatus.ERROR
              : ToolCallStateStatus.DONE;
            const toolCall = turnToolCalls.find((item) => item.runId === runId);
            if (toolCall) {
              toolCall.state = state;
              toolCall.result = shortResult;
              toolCall.endedAt = Date.now();
            }
            ipcEvent.reply(MESSAGE.WORKFLOW_AGENT_TOOL_COMPLETE, {
              sessionId,
              toolName,
              runId,
              state,
              result: shortResult,
            });
          };

          await consumeAgentStream(eventStream, runContext.signal, {
            onText: (text) => {
              output += text;
              pendingText += text;
              ipcEvent.reply(MESSAGE.WORKFLOW_AGENT_STREAM_CHUNK, {
                sessionId,
                chunk: text,
              });
            },
            onToolStart: (toolName, runId, input) => {
              const preamble = pendingText.trim() || undefined;
              pendingText = "";
              turnToolCalls.push({
                runId,
                toolName,
                input: input || {},
                state: ToolCallStateStatus.RUNNING,
                startedAt: Date.now(),
                preamble,
              });
              ipcEvent.reply(MESSAGE.WORKFLOW_AGENT_TOOL_START, {
                sessionId,
                toolName,
                runId,
                input,
                preamble,
              });
            },
            onModelEnd: (_runId, _hasToolCalls, usageMeta) => {
              const extracted = extractUsageFromMeta(usageMeta);
              if (!extracted) {
                return;
              }
              turnUsage = mergeTurnUsage(turnUsage, extracted);
              ipcEvent.reply(MESSAGE.WORKFLOW_AGENT_LLM_USAGE, {
                sessionId,
                turnUsage,
              });
            },
            onToolEnd: (toolName, runId, result) => {
              completeToolCall(
                toolName,
                runId,
                result,
                isFailedToolResult(result),
              );
            },
            onToolError: (toolName, runId, message) => {
              completeToolCall(toolName, runId, `Error: ${message}`, true);
            },
          });

          const reply = getReplyText(output, pendingText, turnToolCalls);
          this.addToHistory(editorSession, redactedInput, reply);
          return await this.finishTurn(
            editorSession,
            redactedInput,
            sentAt,
            {
              output: reply,
            },
            turnToolCalls,
          );
        } catch (err: any) {
          const reply = getReplyText(output, pendingText, turnToolCalls);
          if (runContext.signal.aborted) {
            this.addToHistory(
              editorSession,
              redactedInput,
              reply || "(stopped by the user)",
            );
            return await this.finishTurn(
              editorSession,
              redactedInput,
              sentAt,
              {
                output: reply,
                stopped: true,
              },
              turnToolCalls,
            );
          }
          const rawMsg = err?.message || "Failed to run the workflow agent";
          const errorMsg = normalizeLlmErrorMessage(rawMsg);
          logEveryWhere({
            message: `[WorkflowAgentBridge] run error for ${sessionId}: ${rawMsg}`,
          });

          return await this.finishTurn(
            editorSession,
            redactedInput,
            sentAt,
            {
              output: [reply, `Error: ${errorMsg}`]
                .filter(Boolean)
                .join("\n\n"),
              isError: true,
            },
            turnToolCalls,
          );
        } finally {
          // never leave the recording browser open after a turn
          await editorSession.cleanup?.().catch(() => {});
          editorSession.cleanup = undefined;
          editorSession.interactions?.cancelAll("The build ended.");
          editorSession.interactions = undefined;
          editorSession.setWaitingForUser = undefined;
        }
      },
    });
  };

  // the question or plan and what the user typed stay in the conversation
  private recordAnswer = (
    editorSession: EditorSession,
    value: unknown,
  ): void => {
    if (!editorSession.openInteraction) {
      return;
    }
    const timestamp = Date.now();
    getInteractionMessages(editorSession.openInteraction, value).forEach(
      ({ role, text }) => {
        const isUser = role === ChatRole.HUMAN;
        editorSession.midTurnMessages.push({
          role,
          content: isUser ? redactSecrets(text).text : text,
          timestamp,
          runOutcome: isUser ? null : QUESTION_OUTCOME,
        });
      },
    );
    editorSession.openInteraction = undefined;
  };

  answer = (
    sessionId: string,
    interactionId: string,
    answer: unknown,
  ): boolean => {
    const editorSession = this.sessions.get(sessionId);
    const isAccepted = Boolean(
      editorSession?.interactions?.answer(interactionId, answer),
    );
    if (isAccepted && editorSession) {
      this.recordAnswer(editorSession, answer);
    }
    // the last open question was answered: the agent works again
    if (isAccepted && !editorSession?.interactions?.size) {
      editorSession?.setWaitingForUser?.(false);
    }
    return isAccepted;
  };

  updateCanvas = (sessionId: string, canvas: WorkflowCanvas): void => {
    this.getSession(sessionId).canvas = canvas;
  };

  stop = (sessionId: string): void => {
    agentSupervisor.stopByKey(this.runKey(sessionId), AgentStopReason.USER);
  };

  reset = async (
    sessionId: string,
    workflowIdToClearChat?: number,
  ): Promise<void> => {
    this.stop(sessionId);
    const editorSession = this.sessions.get(sessionId);
    this.sessions.delete(sessionId);

    // the Reset button: delete the saved chat, learn nothing from it
    if (workflowIdToClearChat) {
      await chatHistoryDB.clearHistory(
        ChatPlatform.KEEPER,
        getWorkflowAgentChatId(workflowIdToClearChat),
      );
      return;
    }

    // the user left the editor or switched workflow: save what we learned to memory
    if (editorSession) {
      this.learnFromSession(editorSession).catch(() => {});
    }
  };
}

export const workflowAgentBridge = new WorkflowAgentBridge();
