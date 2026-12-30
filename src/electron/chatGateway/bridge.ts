/**
 * AgentChatBridge — Connects the desktop chat to the MainAgent.
 * Manages the agent sessions, with streaming, tool status updates, and background memory compaction.
 */

import { randomUUID } from "crypto";
import {
  AIMessage,
  HumanMessage,
  SystemMessage,
  type ContentBlock,
} from "@langchain/core/messages";
import { MemorySaver } from "@langchain/langgraph";
import fs from "fs-extra";
import { redactSecrets } from "@/electron/service/secretGuard";
import {
  createMainAgent,
  createAgentFromProfile,
  createBackgroundLLM,
  hasApiKey,
  getModelName,
  type MainAgent,
  ToolContext,
  type IAttachedFileContext,
} from "@/electron/agentCore";
import { agentProfileDB } from "@/electron/database/agentProfile";
import { checkModelCapability } from "@/electron/service/modelCapability";
import { agentSupervisor } from "@/electron/service/agentSupervisor";
import { getAgentMemoryFile } from "@/electron/agentCore/memoryFile";
import { extractMemoryFromConversation } from "./memoryExtraction";
import {
  isErrorResult,
  extractUsageFromMeta,
  consumeAgentStream,
  mergeTurnUsage,
  normalizeLlmErrorMessage,
  truncateToolResult,
} from "@/electron/agentCore/utils";
import { logEveryWhere } from "@/electron/service/util";
import { AGENT_CHAT_ID, chatHistoryDB } from "@/electron/database/chatHistory";
import { experienceRetriever } from "@/electron/agentCore/experienceEngine/experienceRetriever";
import {
  AgentRunType,
  AgentStopReason,
  LLMProvider,
  type ToolCallState,
  type TurnUsage,
} from "@/electron/type";
import { mainWindow } from "@/electron/main";
import { MESSAGE } from "@/electron/constant";
import { TurnToolCalls } from "./turnToolCalls";
import { ChatRole } from "./types";

const COMPACTION_THRESHOLD = 40_000;
const MIN_MESSAGES_FOR_COMPACTION = 10;

export type AgentSession = {
  checkpointer: MemorySaver;
  threadId: string;
  agent: MainAgent | null;
  initPromise: Promise<void> | null;
  provider: LLMProvider;
  contextTokens: number;
  toolContext: ToolContext;
  platformChatId: string;
  agentProfileId: number | null;
  isMainAgentSession: boolean;
  isCompacting: boolean;
  //  Summary text from the last compaction, injected into the new thread on first run
  pendingSummary: string | null;
  // What a stopped swap or transfer had done, the agent reads it in the next run
  stopReport: string;
};

export type AgentRunResult = {
  output: string;
  steps: Array<{
    toolName: string;
    args: unknown;
    result: string;
    success: boolean;
  }>;
  toolCalls: ToolCallState[];
  stopped?: boolean;
  isError?: boolean;
  errorMsg?: string;
  runId: string;
  todoTemplate: string | null;
  turnUsage: NonNullable<TurnUsage>;
};

const createSession = (
  options: Pick<AgentSession, "provider" | "platformChatId"> & {
    agentProfileId?: number | null;
  },
): AgentSession => ({
  provider: options.provider,
  platformChatId: options.platformChatId,
  agentProfileId: options.agentProfileId || null,
  checkpointer: new MemorySaver(),
  threadId: randomUUID(),
  agent: null,
  initPromise: null,
  contextTokens: 0,
  toolContext: new ToolContext(),
  isMainAgentSession: false,
  isCompacting: false,
  pendingSummary: null,
  stopReport: "",
});

// the next run starts with an empty conversation
const resetThread = (session: AgentSession): void => {
  session.threadId = randomUUID();
  session.checkpointer = new MemorySaver();
  session.contextTokens = 0;
  session.stopReport = "";
};

// example: "Stopped. Swap on Jupiter: 120 of 300 wallets, 118 done, 2 failed. 180 not started."
const createStopReport = (session: AgentSession): string => {
  const listReport = session.toolContext.listWalletRun.map((walletRun) =>
    walletRun.getReport(),
  );
  return listReport.length > 0 ? `Stopped. ${listReport.join("\n\n")}` : "";
};

const IMAGE_MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};

const buildHumanMessage = async (
  text: string,
  attachedFiles?: IAttachedFileContext[],
  supportsVision = true,
): Promise<HumanMessage> => {
  const imageFiles = supportsVision
    ? (attachedFiles || []).filter(
        (file) =>
          file.type === "image" &&
          file.filePath &&
          IMAGE_MIME_BY_EXT[file.extension || ""],
      )
    : [];

  if (imageFiles.length === 0) {
    return new HumanMessage(text);
  }

  const contentBlocks: ContentBlock[] = [
    { type: "text", text } as ContentBlock,
  ];

  for (const file of imageFiles) {
    try {
      const buffer = fs.readFileSync(file.filePath);
      const base64 = buffer.toString("base64");
      const mimeType = IMAGE_MIME_BY_EXT[file.extension || ""];
      contentBlocks.push({
        type: "image",
        mimeType,
        data: base64,
      } as ContentBlock);
    } catch {}
  }

  return new HumanMessage({ content: contentBlocks });
};

class AgentChatBridge {
  private sessions = new Map<string, AgentSession>();
  // sessionId -> the plan that waits for the answer of the user
  private mapWaitingPlan = new Map<
    string,
    { plan: string; onAnswer: (approved: boolean) => void }
  >();

  //  Pre-warmed session created at startup, claimed by the first IPC call.
  private prewarmedSessionId: string | null = null;

  private runKey = (sessionId: string) =>
    `${AgentRunType.AGENT_CHAT}:${sessionId}`;

  private buildAgent = async (session: AgentSession): Promise<MainAgent> => {
    if (session.agentProfileId) {
      const [profile] = await agentProfileDB.getOneAgentProfile(
        session.agentProfileId,
      );
      if (!profile) {
        throw new Error(`AgentProfile #${session.agentProfileId} not found`);
      }
      if (profile.isMainAgent) {
        session.isMainAgentSession = true;
        return createMainAgent({
          checkpointer: session.checkpointer,
          provider: session.provider,
          toolContext: session.toolContext,
        });
      }
      session.isMainAgentSession = false;
      return createAgentFromProfile({
        profile,
        checkpointer: session.checkpointer,
        toolContext: session.toolContext,
      });
    }

    session.isMainAgentSession = true;
    return createMainAgent({
      checkpointer: session.checkpointer,
      provider: session.provider,
      toolContext: session.toolContext,
    });
  };

  private initAgentInBackground = (
    sessionKey: string,
    session: AgentSession,
  ) => {
    const notifyReady = (
      ready: boolean,
      agentInstance?: {
        subAgentsCount: number;
        toolsCount: number;
        skillsCount: number;
      },
      options?: { noApiKey?: boolean },
    ) => {
      if (!this.sessions.has(sessionKey)) {
        return;
      }

      mainWindow?.webContents?.send(MESSAGE.DASHBOARD_AGENT_READY, {
        sessionId: sessionKey,
        ready,
        subAgentsCount: agentInstance?.subAgentsCount || 0,
        toolsCount: agentInstance?.toolsCount || 0,
        skillsCount: agentInstance?.skillsCount || 0,
        noApiKey: options?.noApiKey || false,
      });
    };

    session.initPromise = (async () => {
      const keyExists = await hasApiKey(session.provider);
      if (!keyExists) {
        logEveryWhere({
          message:
            "[AgentChatBridge] No API key configured, skipping agent init",
        });
        notifyReady(false, undefined, { noApiKey: true });
        return;
      }

      const agentInstance = await this.buildAgent(session);

      if (
        this.sessions.has(sessionKey) &&
        this.sessions.get(sessionKey) === session
      ) {
        session.agent = agentInstance;
        logEveryWhere({
          message: `[AgentChatBridge] Agent initialised for ${sessionKey}`,
        });
        notifyReady(true, agentInstance);
      } else {
        logEveryWhere({
          message:
            "[AgentChatBridge] Agent init completed but session was replaced",
        });
        agentInstance.cleanup().catch(() => {});
      }
    })()
      .catch((err: any) => {
        logEveryWhere({
          message: `[AgentChatBridge] Agent init failed: ${err?.message}`,
        });
        notifyReady(false);
      })
      .finally(() => {
        session.initPromise = null;
      });
  };

  private getOrCreateAgent = async (
    session: AgentSession,
  ): Promise<MainAgent> => {
    if (session.initPromise) {
      await session.initPromise;
      session.initPromise = null;
    }
    if (session.agent) {
      return session.agent;
    }

    const agentInstance = await this.buildAgent(session);
    session.agent = agentInstance;
    return agentInstance;
  };

  /**
   * Fires after each agent run. When context tokens exceed 40K, summarizes old
   * messages into a compact block, extracts memory, then resets the thread so
   * the next run starts fresh with the summary injected as context.
   * Returns the summary text if compaction ran.
   */
  private compactSessionIfNeeded = async (
    session: AgentSession,
  ): Promise<string | null> => {
    if (session.isCompacting) return null;
    try {
      if (session.contextTokens <= COMPACTION_THRESHOLD) {
        return null;
      }
      session.isCompacting = true;

      const [messages] = await chatHistoryDB.getMessagesForSummarization(
        session.platformChatId,
        session.agentProfileId,
      );
      if (messages.length < MIN_MESSAGES_FOR_COMPACTION) {
        return null;
      }

      const lastId = messages[messages.length - 1]?.id;
      if (!lastId) {
        return null;
      }

      const conversationText = messages
        .map(
          (msg) =>
            `${msg.role === ChatRole.HUMAN ? "User" : "Assistant"}: ${msg.content}`,
        )
        .join("\n\n");

      const llm = await createBackgroundLLM(session.provider);
      const response = await llm.invoke([
        new SystemMessage(
          "Summarize the following conversation in 300-400 words. " +
            "Capture key topics discussed, decisions made, user preferences, " +
            "and important context. Be factual and concise. " +
            "Never include secrets, passwords, private keys, seed phrases, or credentials of any kind in the summary.",
        ),
        new HumanMessage(conversationText),
      ]);

      const rawSummary =
        typeof response.content === "string"
          ? response.content
          : JSON.stringify(response.content);

      // Remove any crypto secrets the LLM may have included despite prompt instructions
      const { text: summaryText } = redactSecrets(rawSummary);

      await extractMemoryFromConversation(
        session.provider,
        messages,
        this.getSessionMemoryFile(session),
      );
      await chatHistoryDB.saveSummary(
        summaryText,
        lastId,
        session.platformChatId,
        session.agentProfileId,
      );
      logEveryWhere({
        message: "[AgentChatBridge] Background summarisation completed",
      });
      return summaryText;
    } catch (err: any) {
      logEveryWhere({
        message: `[AgentChatBridge] Summarisation error: ${err?.message}`,
      });
      return null;
    } finally {
      session.isCompacting = false;
    }
  };

  private getSessionMemoryFile = (session: AgentSession): string =>
    getAgentMemoryFile({
      id: session.agentProfileId,
      isMainAgent: session.isMainAgentSession,
    });

  // Extract memory from messages not yet processed since the last compaction
  // Skip if there are no new messages to process
  private runMemoryExtractionForSession = async (
    session: AgentSession,
  ): Promise<void> => {
    try {
      const [messages] = await chatHistoryDB.getMessagesForSummarization(
        session.platformChatId,
        session.agentProfileId,
      );
      if (messages.length === 0) {
        return;
      }
      await extractMemoryFromConversation(
        session.provider,
        messages,
        this.getSessionMemoryFile(session),
      );
    } catch (err: any) {
      logEveryWhere({
        message: `[AgentChatBridge] Memory extraction error: ${err?.message}`,
      });
    }
  };

  // recreate agent after summary
  private postRunCompaction = (sessionKey: string, session: AgentSession) => {
    this.compactSessionIfNeeded(session)
      .then((summaryText) => {
        if (!summaryText) {
          return;
        }
        const currentSession = this.sessions.get(sessionKey);
        if (!currentSession || currentSession !== session) {
          return;
        }
        if (currentSession.agent)
          currentSession.agent.cleanup().catch(() => {});
        currentSession.agent = null;
        currentSession.initPromise = null;
        resetThread(currentSession);
        currentSession.pendingSummary = summaryText;
        this.initAgentInBackground(sessionKey, currentSession);
        logEveryWhere({
          message: "[AgentChatBridge] Agent recreated after compaction",
        });
      })
      .catch(() => {});
  };

  // IPC Session Management (used by agentCore controller)
  prewarmSession = (provider: LLMProvider): string => {
    const sessionKey = "default";
    const session = createSession({
      provider,
      platformChatId: AGENT_CHAT_ID,
    });
    this.sessions.set(sessionKey, session);
    this.prewarmedSessionId = sessionKey;
    this.initAgentInBackground(sessionKey, session);
    logEveryWhere({
      message: `[AgentChatBridge] Pre-warming IPC session ${sessionKey}`,
    });
    return sessionKey;
  };

  createIpcSession = async (
    provider: LLMProvider,
    agentProfileId: number | null = null,
  ): Promise<{
    sessionId: string;
    session: AgentSession;
  }> => {
    const requestedProvider = provider || LLMProvider.CLAUDE;

    if (
      this.prewarmedSessionId &&
      this.sessions.has(this.prewarmedSessionId) &&
      this.sessions.get(this.prewarmedSessionId)!.provider === requestedProvider
    ) {
      const sessionKey = this.prewarmedSessionId;
      this.prewarmedSessionId = null;
      const session = this.sessions.get(sessionKey)!;
      session.agentProfileId = agentProfileId;
      if (!session.agent && session.initPromise) {
        await session.initPromise.catch(() => {});
        session.initPromise = null;
      }
      return { sessionId: sessionKey, session };
    }

    // Discard pre-warmed if provider differs
    if (this.prewarmedSessionId && this.sessions.has(this.prewarmedSessionId)) {
      const old = this.sessions.get(this.prewarmedSessionId)!;
      if (old.agent) {
        old.agent.cleanup().catch(() => {});
      }
      this.sessions.delete(this.prewarmedSessionId);
      this.prewarmedSessionId = null;
    }

    const sessionKey = randomUUID();
    const session = createSession({
      provider: requestedProvider,
      platformChatId: AGENT_CHAT_ID,
      agentProfileId,
    });
    this.sessions.set(sessionKey, session);
    this.initAgentInBackground(sessionKey, session);
    return { sessionId: sessionKey, session };
  };

  getSession = (sessionId: string): AgentSession | undefined =>
    this.sessions.get(sessionId);

  /**
   * Run the agent with the given input. Returns the final output text
   * and tool steps. Streaming is handled via event.reply.
   */
  runAgent = async (
    sessionId: string,
    input: string,
    options?: {
      // For IPC: the Electron IPC event to stream chunks through.
      ipcEvent?: Electron.IpcMainEvent;
      // Image files to include as multimodal content blocks.
      attachedFiles?: IAttachedFileContext[];
      // Raw user message used for experience retrieval (before context injection)
      rawUserMessage?: string;
    },
  ): Promise<AgentRunResult> => {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error("Session not found or has expired");
    }

    const runId = randomUUID();
    let finalOutput = "";
    let finalTodos: any[] | null = null;
    const textBuffers = new Map<string, string>();
    const steps: AgentRunResult["steps"] = [];
    const turnToolCalls = new TurnToolCalls();
    let isRunEnded = false;
    const createStoppedResult = (): AgentRunResult => {
      session.stopReport = createStopReport(session);
      return {
        output: [finalOutput, session.stopReport].filter(Boolean).join("\n\n"),
        steps,
        toolCalls: turnToolCalls.finish(),
        stopped: true,
        runId,
        todoTemplate: finalTodos ? JSON.stringify(finalTodos) : null,
        turnUsage,
      };
    };
    let turnUsage: NonNullable<TurnUsage> = {
      inputTokens: 0,
      outputTokens: 0,
      cacheRead: 0,
      cacheCreation: 0,
      cacheHitPercent: 0,
    };

    return agentSupervisor.start({
      type: AgentRunType.AGENT_CHAT,
      key: this.runKey(sessionId),
      execute: async (runContext) => {
        runContext.onStop(() => this.answerPlan(sessionId, false));

        try {
          const { agent } = await this.getOrCreateAgent(session);

          // Reset plan state and step-scoping state at the start of each run
          session.toolContext.resetPlanState();
          session.toolContext.resetStepState?.();
          session.toolContext.clearWalletRun();
          session.toolContext.update({
            onToolProgress: (toolRunId, progress) => {
              if (isRunEnded) {
                return;
              }
              turnToolCalls.setProgress(toolRunId, progress);
              options?.ipcEvent?.reply(MESSAGE.DASHBOARD_AGENT_TOOL_PROGRESS, {
                sessionId,
                runId: toolRunId,
                progress,
              });
            },
            // the current wallets are finished, so the agent can stop too
            onWalletRunStopped: () => {
              const isStillWorking = session.toolContext.listWalletRun.some(
                (walletRun) => walletRun.isActive(),
              );
              if (!isRunEnded && !isStillWorking) {
                this.abortRun(sessionId);
              }
            },
          });

          // Retrieve and inject experience hint before first model call (awaited — no LLM, ~100ms)
          if (options?.rawUserMessage) {
            try {
              const hint = await experienceRetriever.retrieve(
                options.rawUserMessage,
              );
              if (hint) {
                session.toolContext.update({ experienceHint: hint });
              }
            } catch {}
          }

          // Capture final todos when all steps complete (used for experience logging)
          session.toolContext.update({
            onAllDone: (todos: any[]) => {
              finalTodos = todos;
            },
          });

          // Wire plan approval and step-advanced callbacks for IPC sessions (desktop app)
          if (options?.ipcEvent) {
            // only the words of the user, not the context that the app adds after them
            session.toolContext.addTypedAddress(
              input.split("CURRENT CONTEXT")[0],
            );
            session.toolContext.update({
              requestPlanApproval: (plan: string) =>
                new Promise<boolean>((resolve) => {
                  // waiting on the user is not "busy"
                  runContext.setWaitingForUser(true);
                  this.mapWaitingPlan.set(sessionId, {
                    plan,
                    onAnswer: (approved) => {
                      runContext.setWaitingForUser(false);
                      resolve(approved);
                    },
                  });
                  options.ipcEvent!.reply(MESSAGE.DASHBOARD_AGENT_PLAN_REVIEW, {
                    sessionId,
                    plan,
                  });
                }),
              onStepAdvanced: (stepContent: string, todos: any[]) => {
                turnToolCalls.updateTodos(todos);
                options.ipcEvent!.reply(MESSAGE.DASHBOARD_AGENT_STEP_ADVANCED, {
                  sessionId,
                  stepContent,
                  todos,
                });
              },
            });
          }

          // Layer 2: redact crypto secrets before they reach the LLM provider
          const { text: redactedInput, secrets: newSecrets } = redactSecrets(
            input.trim(),
          );
          if (newSecrets.size > 0) {
            session.toolContext.mergeSecrets(newSecrets);
            logEveryWhere({
              message: `[AgentChatBridge] Redacted ${newSecrets.size} secret(s) before LLM`,
            });
          }

          const hasImageAttachments =
            options?.attachedFiles?.some((file) => file.type === "image") ||
            false;
          let supportsVision = true;
          if (hasImageAttachments) {
            const modelName = await getModelName(session.provider);
            ({ supportsVision } = await checkModelCapability(
              modelName,
              session.provider,
            ));
          }

          // the agent did not see the end of the stopped run
          const stopNote = session.stopReport
            ? `[The user pressed Stop in the last run. ${session.stopReport}]\n\n`
            : "";
          session.stopReport = "";
          const humanMessage = await buildHumanMessage(
            `${stopNote}${redactedInput}`,
            options?.attachedFiles,
            supportsVision,
          );

          // Inject the compaction summary as the first exchange in the new thread so the agent has session context even after the checkpointer was reset
          const initialMessages: (HumanMessage | AIMessage)[] = [];
          if (session.pendingSummary) {
            initialMessages.push(
              new HumanMessage(
                `This conversation continues from a previous session that was compacted. ` +
                  `Summary of the prior context:\n\n${session.pendingSummary}`,
              ),
              new AIMessage(
                "Understood. I have the context from the previous conversation and will continue from where we left off.",
              ),
            );
            session.pendingSummary = null;
          }
          initialMessages.push(humanMessage);

          const eventStream = agent?.streamEvents(
            { messages: initialMessages },
            {
              configurable: { thread_id: session.threadId },
              version: "v2",
              recursionLimit: 100,
              signal: runContext.signal,
            },
          );

          const toolRunIdMap = new Map<string, string>();

          await consumeAgentStream(eventStream, runContext.signal, {
            onText: (text, evtRunId) => {
              textBuffers.set(
                evtRunId,
                (textBuffers.get(evtRunId) || "") + text,
              );
            },
            onToolStart: (toolName, evtRunId, input, subagentType) => {
              const runIdForReply = evtRunId || `${toolName}_${Date.now()}`;
              toolRunIdMap.set(evtRunId || toolName, runIdForReply);
              turnToolCalls.start(runIdForReply, toolName, input);
              options?.ipcEvent?.reply(MESSAGE.DASHBOARD_AGENT_TOOL_START, {
                sessionId,
                toolName,
                subagentType,
                runId: runIdForReply,
                input,
                startedAt: Date.now(),
              });
            },
            onToolEnd: (toolName, evtRunId, result, input) => {
              const runIdForReply =
                toolRunIdMap.get(evtRunId || toolName) ||
                evtRunId ||
                `${toolName}_end`;
              toolRunIdMap.delete(evtRunId || toolName);
              const shortResult = truncateToolResult(result);
              const isFailed = isErrorResult(result);
              turnToolCalls.complete(runIdForReply, shortResult, isFailed);
              options?.ipcEvent?.reply(MESSAGE.DASHBOARD_AGENT_TOOL_COMPLETE, {
                sessionId,
                toolName,
                runId: runIdForReply,
                result: shortResult,
                endedAt: Date.now(),
              });
              steps.push({
                toolName,
                args: input,
                result,
                success: !isFailed,
              });
            },
            onModelEnd: (evtRunId, hasToolCalls, usageMeta, isTopLevel) => {
              const bufferedText = textBuffers.get(evtRunId) || "";
              textBuffers.delete(evtRunId);

              if (bufferedText && !hasToolCalls) {
                finalOutput += bufferedText;
                options?.ipcEvent?.reply(MESSAGE.DASHBOARD_AGENT_STREAM_CHUNK, {
                  sessionId,
                  chunk: bufferedText,
                });
              }

              const extracted = extractUsageFromMeta(usageMeta);
              if (extracted) {
                turnUsage = mergeTurnUsage(turnUsage, extracted) || turnUsage;
                options?.ipcEvent?.reply(MESSAGE.DASHBOARD_AGENT_LLM_USAGE, {
                  sessionId,
                  turnUsage,
                });
              }

              if (isTopLevel) {
                const inputTokens = extracted
                  ? extracted.inputTokens
                  : usageMeta?.input_tokens || 0;
                if (inputTokens > 0) {
                  session.contextTokens = inputTokens;
                }
              }
            },
          });

          const todoTemplate = finalTodos ? JSON.stringify(finalTodos) : null;

          for (const buffered of textBuffers.values()) {
            if (buffered) {
              finalOutput += buffered;
            }
          }
          textBuffers.clear();

          if (runContext.signal.aborted) {
            return createStoppedResult();
          }

          // Background compaction
          this.postRunCompaction(sessionId, session);
          return {
            output: finalOutput,
            steps,
            toolCalls: turnToolCalls.finish(),
            runId,
            todoTemplate,
            turnUsage,
          };
        } catch (err: any) {
          const todoTemplate = finalTodos ? JSON.stringify(finalTodos) : null;

          for (const buffered of textBuffers.values()) {
            if (buffered) {
              finalOutput += buffered;
            }
          }
          textBuffers.clear();

          if (runContext.signal.aborted) {
            return createStoppedResult();
          }

          const rawMsg = err?.message || "Failed to run agent";
          const errorMsg = normalizeLlmErrorMessage(rawMsg);
          logEveryWhere({
            message: `[AgentChatBridge] Run error: ${rawMsg}`,
          });

          const errorOutput = finalOutput
            ? `${finalOutput}\n\nError: ${errorMsg}`
            : `Error: ${errorMsg}`;

          return {
            output: errorOutput,
            steps,
            toolCalls: turnToolCalls.finish(errorMsg),
            isError: true,
            errorMsg,
            runId,
            todoTemplate,
            turnUsage,
          };
        } finally {
          isRunEnded = true;
          // Clear per-run callbacks so stale closures don't fire in subsequent runs
          const runSession = this.sessions.get(sessionId);
          if (runSession) {
            runSession.toolContext.update({
              onStepAdvanced: undefined,
              onAllDone: undefined,
              experienceHint: null,
              onToolProgress: undefined,
              onWalletRunStopped: undefined,
            });
          }
        }
      },
    });
  };

  isRunning = (sessionId: string): boolean =>
    agentSupervisor.isKeyReserved(this.runKey(sessionId));

  getWaitingPlan = (sessionId: string): string | undefined =>
    this.mapWaitingPlan.get(sessionId)?.plan;

  answerPlan = (sessionId: string, approved: boolean) => {
    const waitingPlan = this.mapWaitingPlan.get(sessionId);
    this.mapWaitingPlan.delete(sessionId);
    waitingPlan?.onAnswer(approved);
  };

  /**
   * A swap or a transfer first finishes the wallets that already started, then the
   * agent stops. A second Stop does not wait for them.
   */
  stopAgent = (sessionId: string) => {
    const listWalletRun =
      this.sessions.get(sessionId)?.toolContext.listWalletRun || [];
    const listWorking = listWalletRun.filter(
      (walletRun) => walletRun.isActive() && !walletRun.isStopping(),
    );
    if (listWorking.length > 0) {
      listWorking.forEach((walletRun) => walletRun.stop());
      return;
    }
    this.abortRun(sessionId);
  };

  private abortRun = (sessionId: string) => {
    agentSupervisor.stopByKey(this.runKey(sessionId), AgentStopReason.USER);
  };

  resetSession = async (sessionId: string) => {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error("Session not found or has expired");

    this.answerPlan(sessionId, false);

    if (session.agent) {
      await session.agent.cleanup();
      session.agent = null;
    }
    session.initPromise = null;
    resetThread(session);
    session.toolContext.clearTypedAddress();
    session.pendingSummary = null;

    this.initAgentInBackground(sessionId, session);
  };

  changeProvider = async (sessionId: string, provider: LLMProvider) => {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error("Session not found or has expired");

    if (session.agent) {
      await session.agent.cleanup();
      session.agent = null;
    }
    session.initPromise = null;
    session.provider = provider;
    resetThread(session);

    this.initAgentInBackground(sessionId, session);
  };

  getStatus = async (sessionId: string) => {
    const session = this.sessions.get(sessionId);
    if (session && !session.agent && !session.initPromise) {
      const keyExists = await hasApiKey(session.provider);
      if (keyExists) {
        logEveryWhere({
          message:
            "[AgentChatBridge] Agent not ready and no init in progress, retrying",
        });
        this.initAgentInBackground(sessionId, session);
      }
    }
    return session;
  };

  // Recreate all sessions (called when tools/skills/MCP change)
  recreateAllSessions = async () => {
    // Notify UI that agent is not ready
    for (const sessionKey of this.sessions.keys()) {
      mainWindow?.webContents?.send(MESSAGE.DASHBOARD_AGENT_READY, {
        sessionId: sessionKey,
        ready: false,
      });
    }

    for (const [sessionKey, session] of this.sessions) {
      if (session.initPromise) {
        await session.initPromise.catch(() => {});
        session.initPromise = null;
      }
      if (session.agent) {
        await session.agent.cleanup().catch(() => {});
        session.agent = null;
      }
      resetThread(session);
      this.initAgentInBackground(sessionKey, session);
    }
    logEveryWhere({
      message: "[AgentChatBridge] Recreated agents for all active sessions",
    });
  };

  // Recreate the session for a specific agent profile (called after profile update)
  invalidateProfileSession = async (agentProfileId: number) => {
    for (const [sessionKey, session] of this.sessions) {
      if (session.agentProfileId !== agentProfileId) {
        continue;
      }
      mainWindow?.webContents?.send(MESSAGE.DASHBOARD_AGENT_READY, {
        sessionId: sessionKey,
        ready: false,
      });
      if (session.initPromise) {
        await session.initPromise.catch(() => {});
        session.initPromise = null;
      }
      if (session.agent) {
        await session.agent.cleanup().catch(() => {});
        session.agent = null;
      }
      resetThread(session);
      this.initAgentInBackground(sessionKey, session);
    }
  };

  getMainAgentSystemPrompt = (): string | null => {
    for (const [, session] of this.sessions) {
      if (session.isMainAgentSession) {
        return session.agent?.systemPrompt || null;
      }
    }
    return null;
  };

  // Close and remove the session for a specific agent profile (called after profile delete)
  cleanupProfileSession = async (agentProfileId: number) => {
    for (const [sessionKey, session] of this.sessions) {
      if (session.agentProfileId !== agentProfileId) {
        continue;
      }
      if (session.initPromise) {
        await session.initPromise.catch(() => {});
        session.initPromise = null;
      }
      if (session.agent) {
        await session.agent.cleanup().catch(() => {});
      }
      this.sessions.delete(sessionKey);
      agentSupervisor.stopByKey(
        this.runKey(sessionKey),
        AgentStopReason.SHUTDOWN,
      );
    }
  };

  // Cleanup all (app quit)
  cleanupAll = async () => {
    for (const [id, session] of this.sessions) {
      // Extract memory before closing app
      await this.runMemoryExtractionForSession(session).catch(() => {});
      if (session.agent) {
        try {
          await session.agent.cleanup();
        } catch (err: any) {
          logEveryWhere({
            message: `[AgentChatBridge] Cleanup error for ${id}: ${err?.message}`,
          });
        }
      }
    }
    this.sessions.clear();
  };
}

export const agentChatBridge = new AgentChatBridge();
