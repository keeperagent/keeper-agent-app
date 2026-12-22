import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { MESSAGE } from "@/electron/constant";
import { actSaveAgentStats, agentSelector, LLMProvider } from "@/redux/agent";
import { ChatRole } from "@/electron/chatGateway/types";
import { type TurnUsage } from "@/electron/type";
import {
  type ToolCallState,
  ToolCallStateStatus,
} from "@/component/AgentChatView/util";
import {
  normalizeTodoItemStatus,
  TodoItemStatus,
} from "@/component/AgentChatView/ToolCallCard/util";

const looksLikeEncryptKey = (text: string): boolean => {
  if (text.length > 128) {
    return false;
  }
  if (text.includes("?")) {
    return false;
  }
  if (/[.!]\s+[A-Z]/.test(text)) {
    return false;
  }
  const wordCount = text.trim().split(/\s+/).length;
  if (wordCount > 5) {
    return false;
  }
  return true;
};

type AgentToolStep = {
  toolName: string;
  args: unknown;
  result: string;
  success: boolean;
};

type AgentMessage = {
  id?: number;
  role: ChatRole;
  content: string;
  timestamp?: number;
  toolCalls?: ToolCallState[];
};

const HISTORY_PAGE_SIZE = 20;
type HistoryCursor = { timestamp: number; id: number };

const mapHistoryRow = (row: any): AgentMessage => {
  const toolCalls = parseToolCallSequence(row.toolCallSequence);
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    timestamp: row.timestamp,
    toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
  };
};

const getHistoryCursor = (rows: any[]): HistoryCursor | null => {
  const oldestRow = rows[0];
  if (!oldestRow?.id || !oldestRow?.timestamp) {
    return null;
  }

  return { timestamp: Number(oldestRow.timestamp), id: Number(oldestRow.id) };
};

const isErrorResult = (result: unknown): boolean => {
  if (typeof result !== "string") {
    return false;
  }
  if (result.startsWith("Error")) {
    return true;
  }
  try {
    const parsed = JSON.parse(result);
    return (
      parsed?.success === false ||
      parsed?.status === "error" ||
      (typeof parsed?.status === "string" &&
        parsed.status.startsWith("blocked_"))
    );
  } catch {
    return false;
  }
};

const parseToolCallSequence = (
  raw: string | null | undefined,
): ToolCallState[] => {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed;
  } catch {
    return [];
  }
};

const normalizeSteps = (steps: any[]): AgentToolStep[] => {
  if (!Array.isArray(steps)) {
    return [];
  }

  return steps.map((step) => ({
    toolName: step?.toolName || "",
    args: step?.args,
    result: step?.result || "",
    success: Boolean(step?.success),
  }));
};

// Persist sessions per profile so switching back reuses the same session (no MCP reconnect, no cache loss).
type PersistedAgentStats = {
  subAgentsCount: number;
  toolsCount: number;
  skillsCount: number;
};

const persistedSessions = new Map<
  string,
  { sessionId: string; agentReady: boolean; agentStats?: PersistedAgentStats }
>();

const getSessionKey = (profileId: number | null): string => String(profileId);

const useDashboardAgent = (profileId: number | null = null) => {
  const sessionKey = getSessionKey(profileId);
  const persistedSession = persistedSessions.get(sessionKey);

  const dispatch = useDispatch();
  const agentState = useSelector(agentSelector);
  const llmProvider =
    (agentState?.selectedAgentProfile?.llmProvider as LLMProvider) ||
    LLMProvider.CLAUDE;

  const [sessionId, setSessionId] = useState<string | null>(
    persistedSession?.sessionId ?? null,
  );
  const [conversation, setConversation] = useState<AgentMessage[]>([]);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  // true once the first history page has arrived
  const [hasLoadedHistory, setHasLoadedHistory] = useState(false);
  const historyCursorRef = useRef<HistoryCursor | null>(null);
  const historyRequestsRef = useRef<Map<string, "newest" | "older">>(new Map());
  const [steps, setSteps] = useState<AgentToolStep[]>([]);
  const [output, setOutput] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  /** True once MCP is connected and tools are loaded for the current session. */
  const [agentReady, setAgentReady] = useState(
    persistedSession?.agentReady ?? false,
  );
  const [error, setError] = useState<string | null>(null);
  const [streamingContent, setStreamingContent] = useState<string>("");
  const [executingTool, setExecutingTool] = useState<string | null>(null);
  const [toolCallStates, setToolCallStates] = useState<ToolCallState[]>([]);
  const toolCallMapRef = useRef<Map<string, ToolCallState>>(new Map());
  const [turnUsage, setTurnUsage] = useState<TurnUsage>(null);
  const [planReview, setPlanReview] = useState<{
    sessionId: string;
    plan: string;
  } | null>(null);

  const sessionIdRef = useRef<string | null>(sessionId);
  const profileIdRef = useRef<number | null>(profileId);
  const agentStatsRef = useRef<PersistedAgentStats | null>(
    persistedSession?.agentStats || null,
  );
  const streamingContentRef = useRef<string>("");
  const preTurnContentRef = useRef<string>("");
  // Tracks full todo list across write_todos calls — agent sometimes drops earlier items
  const mergedTodosRef = useRef<
    Map<string, { status: TodoItemStatus; type?: string }>
  >(new Map());
  // Tracks nested tool call depth so inner tool completions don't clear the badge
  const toolDepthRef = useRef<number>(0);
  const dispatchRef = useRef(dispatch);
  // Tracks the latest conversation so IPC event callbacks always see the current value
  const conversationRef = useRef<AgentMessage[]>(conversation);
  /* Set to true when the agent's last response asked the user for their encryptKey. */
  const expectingEncryptKeyRef = useRef(false);
  /** If DASHBOARD_AGENT_READY arrives before CREATE_SESSION_RES, we apply it when sessionId is set. */
  const pendingReadyRef = useRef<{
    sessionId: string;
    ready: boolean;
    subAgentsCount: number;
    toolsCount: number;
    skillsCount: number;
  } | null>(null);

  sessionIdRef.current = sessionId;
  persistedSessions.set(sessionKey, {
    sessionId: sessionId || "",
    agentReady,
    agentStats: agentStatsRef.current ?? undefined,
  });
  dispatchRef.current = dispatch;
  conversationRef.current = conversation;
  profileIdRef.current = profileId;

  const saveMessageToDB = useCallback((msg: AgentMessage) => {
    window?.electron?.send(MESSAGE.CHAT_HISTORY_SAVE_MESSAGE, {
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp || Date.now(),
      agentProfileId: profileIdRef.current,
      toolCallSequence: msg.toolCalls ? JSON.stringify(msg.toolCalls) : null,
    });

    // Detect when the agent asks the user for their encryptKey so the next
    // user message can be intercepted and redacted before DB/display.
    if (msg.role === ChatRole.AI) {
      const lower = msg.content.toLowerCase();
      expectingEncryptKeyRef.current =
        lower.includes("encryptkey") ||
        lower.includes("encrypt key") ||
        lower.includes("secret key") ||
        lower.includes("encryption key");
    }
  }, []);

  // Restore agentStats from the persisted session when switching back to a profile
  // whose session is already ready (CREATE_SESSION_RES won't fire again).
  useEffect(() => {
    if (persistedSession?.agentReady && persistedSession?.agentStats) {
      dispatch(actSaveAgentStats(persistedSession.agentStats));
    }
  }, []);

  useEffect(() => {
    const handleLoad = (_event: any, payload: any) => {
      const { data, hasMore, requestId } = payload || {};
      const requestKind = historyRequestsRef.current.get(requestId);
      if (!requestKind) {
        return;
      }
      historyRequestsRef.current.delete(requestId);

      const rows = Array.isArray(data) ? data : [];
      const pageMessages = rows.map(mapHistoryRow);
      const cursor = getHistoryCursor(rows);
      if (cursor) {
        historyCursorRef.current = cursor;
      }
      setHasOlderMessages(
        Boolean(hasMore) && Boolean(historyCursorRef.current),
      );

      if (requestKind === "newest") {
        if (pageMessages.length > 0) {
          setConversation(pageMessages);
        }
        setHasLoadedHistory(true);
        return;
      }
      setConversation((previous) => [...pageMessages, ...previous]);
      setIsLoadingOlder(false);
    };

    const unsubscribe = window?.electron?.on(
      MESSAGE.CHAT_HISTORY_LOAD_RES,
      handleLoad,
    );

    const requestId = crypto.randomUUID();
    historyRequestsRef.current.set(requestId, "newest");
    window?.electron?.send(MESSAGE.CHAT_HISTORY_LOAD, {
      agentProfileId: profileIdRef.current,
      limit: HISTORY_PAGE_SIZE,
      requestId,
    });

    return () => {
      unsubscribe?.();
      historyRequestsRef.current.clear();
    };
  }, []);

  const loadOlderMessages = useCallback(() => {
    if (
      isLoadingOlder ||
      !hasOlderMessages ||
      !historyCursorRef.current ||
      historyRequestsRef.current.size > 0
    ) {
      return;
    }
    setIsLoadingOlder(true);
    const requestId = crypto.randomUUID();
    historyRequestsRef.current.set(requestId, "older");
    window?.electron?.send(MESSAGE.CHAT_HISTORY_LOAD, {
      agentProfileId: profileIdRef.current,
      limit: HISTORY_PAGE_SIZE,
      before: historyCursorRef.current,
      requestId,
    });
  }, [isLoadingOlder, hasOlderMessages]);

  const resetHistoryPaging = () => {
    historyRequestsRef.current.clear();
    historyCursorRef.current = null;
    setHasOlderMessages(false);
    setIsLoadingOlder(false);
  };

  useEffect(() => {
    const handleCreateSession = (_event: any, payload: any) => {
      setCreatingSession(false);
      const { data, error: errMessage } = payload || {};
      if (errMessage) {
        setError(errMessage);
        return;
      }

      const newSessionId = data?.sessionId;
      setSessionId(newSessionId || null);

      // No API key configured — mark as "ready" so UI doesn't show "Preparing agent" forever
      if (data?.noApiKey) {
        setAgentReady(true);
        return;
      }
      // Use ready from response, or from pending DASHBOARD_AGENT_READY if it arrived first (race fix)
      const pending =
        pendingReadyRef.current?.sessionId === newSessionId
          ? pendingReadyRef.current
          : null;
      if (pending) {
        pendingReadyRef.current = null;
        setAgentReady(true);
        const pendingStats = {
          subAgentsCount: pending.subAgentsCount,
          toolsCount: pending.toolsCount,
          skillsCount: pending.skillsCount,
        };
        agentStatsRef.current = pendingStats;
        dispatchRef.current(actSaveAgentStats(pendingStats));
      } else {
        setAgentReady(Boolean(data?.agentReady));
        if (data?.agentReady) {
          const sessionStats = {
            subAgentsCount: data.subAgentsCount,
            toolsCount: data.toolsCount,
            skillsCount: data.skillsCount,
          };
          agentStatsRef.current = sessionStats;
          dispatchRef.current(actSaveAgentStats(sessionStats));
        }
      }
      setSteps([]);
      setOutput("");
      setError(null);
    };

    const handleRun = (_event: any, payload: any) => {
      const { data, error: errMessage } = payload || {};
      if (errMessage) {
        const failedToolCalls = Array.from(toolCallMapRef.current.values()).map(
          (toolCall) =>
            toolCall.state === ToolCallStateStatus.RUNNING
              ? {
                  ...toolCall,
                  state: ToolCallStateStatus.ERROR,
                  result: errMessage,
                }
              : toolCall,
        );
        if (failedToolCalls.length > 0) {
          const errorMessage: AgentMessage = {
            role: ChatRole.AI,
            content: `Error: ${errMessage}`,
            timestamp: Date.now(),
            toolCalls: failedToolCalls,
          };
          setConversation((prev) => [...prev, errorMessage]);
          saveMessageToDB(errorMessage);
        } else {
          setError(errMessage);
        }
        setLoading(false);
        setStreamingContent("");
        streamingContentRef.current = "";
        preTurnContentRef.current = "";
        setExecutingTool(null);
        toolDepthRef.current = 0;
        setToolCallStates([]);
        toolCallMapRef.current.clear();
        return;
      }

      const result = data || {};
      const normalizedSteps = normalizeSteps(result?.steps || []);

      // Mark any tool calls still RUNNING as ERROR (e.g. tool schema validation failed mid-run)
      const runErrorMsg = result?.isError
        ? result?.errorMsg || "Unknown error"
        : null;
      for (const [runId, toolCall] of toolCallMapRef.current.entries()) {
        if (toolCall.state === ToolCallStateStatus.RUNNING) {
          toolCallMapRef.current.set(runId, {
            ...toolCall,
            state: ToolCallStateStatus.ERROR,
            ...(runErrorMsg ? { result: runErrorMsg } : {}),
          });
        }
      }

      // Auto-complete any remaining in_progress todos (communicate steps have no subagent task)
      if (mergedTodosRef.current.size > 0) {
        let hasInProgress = false;
        for (const [content, meta] of mergedTodosRef.current.entries()) {
          if (meta.status === TodoItemStatus.IN_PROGRESS) {
            mergedTodosRef.current.set(content, {
              ...meta,
              status: TodoItemStatus.COMPLETED,
            });
            hasInProgress = true;
          }
        }
        if (hasInProgress) {
          let lastWriteTodosRunId: string | null = null;
          for (const [mapRunId, mapEntry] of toolCallMapRef.current.entries()) {
            if (mapEntry.toolName === "write_todos") {
              lastWriteTodosRunId = mapRunId;
            }
          }
          if (lastWriteTodosRunId) {
            const lastWriteTodosEntry =
              toolCallMapRef.current.get(lastWriteTodosRunId)!;
            const mergedArray = Array.from(
              mergedTodosRef.current.entries(),
            ).map(([content, { status, type }]) => ({ content, status, type }));
            toolCallMapRef.current.set(lastWriteTodosRunId, {
              ...lastWriteTodosEntry,
              input: { todos: mergedArray },
            });
          }
        }
      }

      // Snapshot completed tool calls before clearing, so they can be attached to the message
      const completedToolCalls = Array.from(toolCallMapRef.current.values());

      // Combine deferred pre-turn text with remaining streamed content
      // Pre-turn text was deferred so tool calls appear before it in the UI
      const preTurnContent = preTurnContentRef.current;
      preTurnContentRef.current = "";
      const remainingContent =
        result?.output || streamingContentRef.current || "";
      const finalContent = [preTurnContent, remainingContent]
        .map((s) => s.trim())
        .filter(Boolean)
        .join("\n\n");

      // Clear streaming state before appending to conversation to prevent
      // a render window where both the streaming bubble and final message are visible
      streamingContentRef.current = "";
      setStreamingContent("");

      if (finalContent) {
        const assistantMessage: AgentMessage = {
          role: ChatRole.AI,
          content: finalContent,
          timestamp: Date.now(),
          toolCalls:
            completedToolCalls.length > 0 ? completedToolCalls : undefined,
        };
        setConversation((prev) => [...prev, assistantMessage]);
        saveMessageToDB(assistantMessage);
      } else if (result?.isError) {
        // Top-level run error — show the error message directly
        const errorMessage: AgentMessage = {
          role: ChatRole.AI,
          content: `Error: ${result.errorMsg || "An error occurred."}`,
          timestamp: Date.now(),
          toolCalls:
            completedToolCalls.length > 0 ? completedToolCalls : undefined,
        };
        setConversation((prev) => [...prev, errorMessage]);
        saveMessageToDB(errorMessage);
      } else {
        // No streaming content — check if any steps failed and surface the error
        const failedStep = (result?.steps || []).find((s: any) => !s.success);
        if (failedStep) {
          const errorMessage: AgentMessage = {
            role: ChatRole.AI,
            content: `Error: ${failedStep.result || "An error occurred while executing the task."}`,
            timestamp: Date.now(),
            toolCalls:
              completedToolCalls.length > 0 ? completedToolCalls : undefined,
          };
          setConversation((prev) => [...prev, errorMessage]);
          saveMessageToDB(errorMessage);
        } else if (completedToolCalls.length > 0) {
          // Tools ran but produced no final text — attach tool cards to the last AI message
          setConversation((prev) => {
            if (prev.length === 0) {
              return prev;
            }
            const last = prev[prev.length - 1];
            if (last.role === ChatRole.AI) {
              return [
                ...prev.slice(0, -1),
                { ...last, toolCalls: completedToolCalls },
              ];
            }

            // Last entry is not an AI message — append a synthetic assistant turn
            return [
              ...prev,
              {
                role: ChatRole.AI,
                content: "",
                timestamp: Date.now(),
                toolCalls: completedToolCalls,
              },
            ];
          });
        }
      }

      setSteps(normalizedSteps);
      setOutput(result?.output || "");
      setError(null);
      if (result?.turnUsage) {
        setTurnUsage(result.turnUsage);
      }
      setLoading(false);
      setStreamingContent("");
      streamingContentRef.current = "";
      preTurnContentRef.current = "";
      setExecutingTool(null);
      toolDepthRef.current = 0;
      setToolCallStates([]);
      toolCallMapRef.current.clear();
    };

    const handleReset = (_event: any, payload: any) => {
      const { error: errMessage } = payload || {};
      if (errMessage) {
        setError(errMessage);
        return;
      }
      setAgentReady(false);
      setConversation([]);
      resetHistoryPaging();
      setSteps([]);
      setOutput("");
      setError(null);
    };

    const handleStreamChunk = (_event: any, payload: any) => {
      const { sessionId: payloadSessionId, chunk } = payload || {};
      if (payloadSessionId === sessionIdRef.current && chunk) {
        streamingContentRef.current += chunk;
        setStreamingContent(streamingContentRef.current);
      }
    };

    const handleToolStart = (_event: any, payload: any) => {
      const {
        sessionId: payloadSessionId,
        toolName,
        subagentType,
        runId,
        input,
        startedAt,
      } = payload || {};
      if (payloadSessionId === sessionIdRef.current && toolName) {
        // Defer any accumulated streaming text — save it to preTurnContentRef
        // so it appears after the tool call group instead of before it
        if (streamingContentRef.current.trim()) {
          preTurnContentRef.current = streamingContentRef.current.trim();
          streamingContentRef.current = "";
          setStreamingContent("");
        }
        toolDepthRef.current += 1;
        // For task tool show the subagent name; for inner tools show the tool display name
        setExecutingTool(subagentType || toolName);

        // Track this tool call as a structured state entry
        const resolvedRunId = runId || `${toolName}_${Date.now()}`;
        // Normalize input: LangChain sometimes wraps tool input as {input: '<json>'} string
        let normalizedInput: Record<string, unknown> = input || {};
        if (typeof (normalizedInput as any)?.input === "string") {
          try {
            const parsed = JSON.parse((normalizedInput as any).input);
            if (
              parsed &&
              typeof parsed === "object" &&
              !Array.isArray(parsed)
            ) {
              normalizedInput = parsed;
            }
          } catch {}
        }
        const newToolCall: ToolCallState = {
          runId: resolvedRunId,
          toolName,
          input: normalizedInput,
          state: ToolCallStateStatus.RUNNING,
          startedAt: startedAt || Date.now(),
        };
        toolCallMapRef.current.set(resolvedRunId, newToolCall);
        setToolCallStates(Array.from(toolCallMapRef.current.values()));
      }
    };

    const handleToolComplete = (_event: any, payload: any) => {
      const {
        sessionId: payloadSessionId,
        toolName,
        runId,
        result,
        endedAt,
      } = payload || {};
      if (payloadSessionId === sessionIdRef.current) {
        // Update the matching tool call to done state
        if (runId && toolCallMapRef.current.has(runId)) {
          const existing = toolCallMapRef.current.get(runId)!;
          const isError = isErrorResult(result);

          let patchedInput = existing.input;
          if (toolName === "write_todos") {
            const inputTodos: any[] = (existing.input as any)?.todos || [];
            for (const item of inputTodos) {
              if (item.content) {
                mergedTodosRef.current.set(item.content, {
                  status: normalizeTodoItemStatus(item.status),
                  type: item.type,
                });
              }
            }
            const mergedArray = Array.from(
              mergedTodosRef.current.entries(),
            ).map(([content, { status, type }]) => ({ content, status, type }));
            patchedInput = { todos: mergedArray };
          }

          toolCallMapRef.current.set(runId, {
            ...existing,
            input: patchedInput,
            state: isError
              ? ToolCallStateStatus.ERROR
              : ToolCallStateStatus.DONE,
            result,
            endedAt: endedAt || Date.now(),
          });
          setToolCallStates(Array.from(toolCallMapRef.current.values()));
        }

        toolDepthRef.current = Math.max(0, toolDepthRef.current - 1);
        // Only clear the badge when all nested tool calls have finished
        if (toolDepthRef.current === 0) {
          setExecutingTool(null);
          toolDepthRef.current = 0;
        } else {
          // Inner tool done — step back up to show the outer subagent context
          setExecutingTool(toolName || null);
        }
      }
    };

    const handleAgentReady = (_event: any, payload: any) => {
      const {
        sessionId: payloadSessionId,
        ready,
        noApiKey,
        subAgentsCount,
        toolsCount,
        skillsCount,
      } = payload || {};
      const payloadReady = !!ready;

      // No API key configured — mark as "ready" so UI doesn't show "Preparing agent" forever
      if (noApiKey) {
        if (payloadSessionId === sessionIdRef.current) {
          setAgentReady(true);
          setCreatingSession(false);
        }
        pendingReadyRef.current = null;
        return;
      }

      if (payloadSessionId === sessionIdRef.current) {
        setAgentReady(payloadReady);
        if (payloadReady) {
          const readyStats = { subAgentsCount, toolsCount, skillsCount };
          agentStatsRef.current = readyStats;
          dispatchRef.current(actSaveAgentStats(readyStats));
        }
        pendingReadyRef.current = null;
      } else if (payloadSessionId && payloadReady) {
        // Ready arrived before CREATE_SESSION_RES; apply when sessionId is set in handleCreateSession
        pendingReadyRef.current = {
          sessionId: payloadSessionId,
          ready: true,
          subAgentsCount: subAgentsCount || 0,
          toolsCount: toolsCount || 0,
          skillsCount: skillsCount || 0,
        };
      }
    };

    const handleStepAdvanced = (_event: any, payload: any) => {
      const { sessionId: payloadSessionId, todos } = payload || {};
      if (payloadSessionId === sessionIdRef.current && Array.isArray(todos)) {
        for (const item of todos) {
          if (item.content) {
            mergedTodosRef.current.set(item.content, {
              status: normalizeTodoItemStatus(item.status),
              type: item.type,
            });
          }
        }
        let lastWriteTodosRunId: string | null = null;
        for (const [mapRunId, mapEntry] of toolCallMapRef.current.entries()) {
          if (mapEntry.toolName === "write_todos") {
            lastWriteTodosRunId = mapRunId;
          }
        }
        if (lastWriteTodosRunId) {
          const lastWriteTodosEntry =
            toolCallMapRef.current.get(lastWriteTodosRunId)!;
          const mergedTodos = Array.from(mergedTodosRef.current.entries()).map(
            ([content, meta]) => ({
              content,
              status: meta.status,
              type: meta.type,
            }),
          );
          toolCallMapRef.current.set(lastWriteTodosRunId, {
            ...lastWriteTodosEntry,
            input: { todos: mergedTodos },
          });
          setToolCallStates(Array.from(toolCallMapRef.current.values()));
        }
      }
    };

    const handleStop = (_event: any, payload: any) => {
      const { error: errMessage } = payload || {};
      if (errMessage) {
        setError(errMessage);
      }
    };

    const handlePlanReview = (_event: any, payload: any) => {
      const { sessionId: payloadSessionId, plan } = payload || {};
      if (payloadSessionId === sessionIdRef.current && plan) {
        setPlanReview({ sessionId: payloadSessionId, plan });
      }
    };

    const handleChangeProvider = (_event: any, payload: any) => {
      const { error: errMessage } = payload || {};
      if (errMessage) {
        setError(errMessage);
        return;
      }
      setAgentReady(false);
      setSteps([]);
      setOutput("");
      setError(null);
      // Keep conversation so chat history stays visible after switching model
    };

    const handleLlmUsage = (_event: any, payload: any) => {
      const { sessionId: payloadSessionId, turnUsage: usage } = payload || {};
      if (payloadSessionId === sessionIdRef.current && usage) {
        setTurnUsage(usage);
      }
    };

    const unsubscribers = [
      window?.electron?.on(
        MESSAGE.DASHBOARD_AGENT_CREATE_SESSION_RES,
        handleCreateSession,
      ),
      window?.electron?.on(MESSAGE.DASHBOARD_AGENT_RUN_RES, handleRun),
      window?.electron?.on(
        MESSAGE.DASHBOARD_AGENT_STREAM_CHUNK,
        handleStreamChunk,
      ),
      window?.electron?.on(MESSAGE.DASHBOARD_AGENT_TOOL_START, handleToolStart),
      window?.electron?.on(
        MESSAGE.DASHBOARD_AGENT_TOOL_COMPLETE,
        handleToolComplete,
      ),
      window?.electron?.on(
        MESSAGE.DASHBOARD_AGENT_RESET_SESSION_RES,
        handleReset,
      ),
      window?.electron?.on(MESSAGE.DASHBOARD_AGENT_READY, handleAgentReady),
      window?.electron?.on(
        MESSAGE.DASHBOARD_AGENT_CHANGE_PROVIDER_RES,
        handleChangeProvider,
      ),
      window?.electron?.on(MESSAGE.DASHBOARD_AGENT_STOP_RES, handleStop),
      window?.electron?.on(
        MESSAGE.DASHBOARD_AGENT_PLAN_REVIEW,
        handlePlanReview,
      ),
      window?.electron?.on(
        MESSAGE.DASHBOARD_AGENT_STEP_ADVANCED,
        handleStepAdvanced,
      ),
      window?.electron?.on(MESSAGE.DASHBOARD_AGENT_LLM_USAGE, handleLlmUsage),
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe?.());
    };
  }, [saveMessageToDB]);

  // On mount: if we already have a sessionId but agentReady is false, query the main
  // process for the current agent status. This handles the case where DASHBOARD_AGENT_READY
  // fired while this component was unmounted (e.g., during a reset or provider change).
  useEffect(() => {
    if (!sessionId || agentReady) {
      return;
    }

    const handleStatus = (_event: any, payload: any) => {
      const { data } = payload || {};
      if (data?.sessionId !== sessionIdRef.current) {
        return;
      }
      if (!data?.ready) {
        return;
      }
      setAgentReady(true);
      const statusStats = {
        subAgentsCount: data.subAgentsCount,
        toolsCount: data.toolsCount,
        skillsCount: data.skillsCount,
      };
      agentStatsRef.current = statusStats;
      dispatchRef.current(actSaveAgentStats(statusStats));
    };

    const unsubscribe = window?.electron?.on(
      MESSAGE.DASHBOARD_AGENT_GET_STATUS_RES,
      handleStatus,
    );
    window?.electron?.send(MESSAGE.DASHBOARD_AGENT_GET_STATUS, { sessionId });

    return () => {
      unsubscribe?.();
    };
  }, [sessionId, agentReady]);

  // Watch for provider changes from Redux and send IPC to reinit agent.
  // Keep conversation history visible (do not clear); only reset ready state and in-flight UI.
  const prevProviderRef = useRef(llmProvider);
  useEffect(() => {
    if (prevProviderRef.current === llmProvider) {
      return;
    }
    prevProviderRef.current = llmProvider;
    if (!sessionIdRef.current) {
      return;
    }
    setAgentReady(false);
    setSteps([]);
    setOutput("");
    setError(null);
    window?.electron?.send(MESSAGE.DASHBOARD_AGENT_CHANGE_PROVIDER, {
      sessionId: sessionIdRef.current,
      provider: llmProvider,
    });
  }, [llmProvider]);

  const createSession = useCallback(() => {
    setCreatingSession(true);
    setError(null);
    window?.electron?.send(MESSAGE.DASHBOARD_AGENT_CREATE_SESSION, {
      provider: llmProvider,
      agentProfileId: profileIdRef.current,
    });
  }, [llmProvider]);

  const sendMessage = useCallback(
    (
      input: string,
      options?: { encryptKey?: string; displayText?: string },
    ) => {
      if (!sessionIdRef.current) {
        setError("Agent session is not ready. Please try again in a moment.");
        return;
      }
      if (!input || input.trim().length === 0) {
        setError("Message must not be empty");
        return;
      }

      // If the agent previously asked for an encryptKey, treat this message as
      // the key — store it in the IPC payload and replace display/DB content
      // with a safe placeholder. Always reset the flag after one message.
      let resolvedEncryptKey = options?.encryptKey;
      let displayText = (options?.displayText || input).trim();
      if (expectingEncryptKeyRef.current) {
        expectingEncryptKeyRef.current = false;
        if (displayText && looksLikeEncryptKey(displayText)) {
          resolvedEncryptKey = displayText;
          displayText = "[ENCRYPT_KEY]";
        }
      }

      // displayText is the clean user-visible text (no context block).
      // input is the full message sent to the agent (includes context JSON).
      const contentForDisplay = displayText;

      const userMessage: AgentMessage = {
        role: ChatRole.HUMAN,
        content: contentForDisplay,
        timestamp: Date.now(),
      };
      setConversation((prev) => [...prev, userMessage]);

      // Persist only the clean user text — never the appended context block.
      window?.electron?.send(MESSAGE.CHAT_HISTORY_SAVE_MESSAGE, {
        role: userMessage.role,
        content: userMessage.content,
        timestamp: userMessage.timestamp,
        agentProfileId: profileIdRef.current,
      });

      setLoading(true);
      setError(null);
      setStreamingContent("");
      streamingContentRef.current = "";
      preTurnContentRef.current = "";
      setExecutingTool(null);
      toolDepthRef.current = 0;
      setToolCallStates([]);
      toolCallMapRef.current.clear();
      mergedTodosRef.current.clear();
      setTurnUsage(null);
      window?.electron?.send(MESSAGE.DASHBOARD_AGENT_RUN, {
        sessionId: sessionIdRef.current,
        input,
        encryptKey: resolvedEncryptKey,
      });
    },
    [],
  );

  const resetSession = useCallback(() => {
    if (!sessionIdRef.current) {
      return;
    }
    setConversation([]);
    resetHistoryPaging();
    setSteps([]);
    setOutput("");
    setError(null);
    setStreamingContent("");
    streamingContentRef.current = "";
    preTurnContentRef.current = "";
    setExecutingTool(null);
    setPlanReview(null);
    toolDepthRef.current = 0;
    setToolCallStates([]);
    toolCallMapRef.current.clear();
    expectingEncryptKeyRef.current = false;
    window?.electron?.send(MESSAGE.CHAT_HISTORY_CLEAR, {
      agentProfileId: profileIdRef.current,
    });
    window?.electron?.send(MESSAGE.DASHBOARD_AGENT_RESET_SESSION, {
      sessionId: sessionIdRef.current,
    });
  }, []);

  const stopAgent = useCallback(() => {
    if (!sessionIdRef.current) return;
    window?.electron?.send(MESSAGE.DASHBOARD_AGENT_STOP, {
      sessionId: sessionIdRef.current,
    });
  }, []);

  const approvePlan = useCallback(
    (approved: boolean) => {
      const currentPlanReview = planReview;
      if (!currentPlanReview) {
        return;
      }
      setPlanReview(null);

      window?.electron?.send(MESSAGE.DASHBOARD_AGENT_PLAN_APPROVAL, {
        sessionId: currentPlanReview.sessionId,
        approved,
      });
    },
    [planReview, saveMessageToDB],
  );

  return {
    sessionId,
    conversation,
    hasOlderMessages,
    isLoadingOlder,
    hasLoadedHistory,
    loadOlderMessages,
    steps,
    output,
    loading,
    creatingSession,
    agentReady,
    error,
    streamingContent,
    executingTool,
    toolCallStates,
    planReview,
    turnUsage,
    llmProvider,
    createSession,
    sendMessage,
    stopAgent,
    resetSession,
    approvePlan,
    setError,
  };
};

const useAgentReadyStats = (active: boolean) => {
  const dispatch = useDispatch();

  useEffect(() => {
    if (!active) {
      return;
    }

    const handleAgentReady = (_event: any, payload: any) => {
      const { ready, subAgentsCount, toolsCount, skillsCount } = payload || {};
      if (ready) {
        dispatch(
          actSaveAgentStats({ subAgentsCount, toolsCount, skillsCount }),
        );
      }
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.DASHBOARD_AGENT_READY,
      handleAgentReady,
    );

    return () => {
      unsubscribe?.();
    };
  }, [dispatch, active]);
};

const invalidatePersistedSession = (profileId: number) => {
  persistedSessions.delete(getSessionKey(profileId));
};

export {
  useDashboardAgent,
  useAgentReadyStats,
  invalidatePersistedSession,
  parseToolCallSequence,
};
