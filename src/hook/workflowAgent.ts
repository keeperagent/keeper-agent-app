import { useCallback, useEffect, useRef, useState } from "react";
import { uid } from "uid";
import { MESSAGE } from "@/electron/constant";
import { ChatRole } from "@/electron/chatGateway/types";
import type { IpcWorkflowAgentRunPayload } from "@/electron/ipcTypes";
import {
  type BrowserEvent,
  BrowserEventType,
  type ToolCallState,
  ToolCallStateStatus,
  type TurnUsage,
} from "@/electron/type";
import type { ProposalPayload } from "@/electron/workflowAgent/proposal";
import {
  InteractionKind,
  type InteractionRequest,
  PlanDecision,
} from "@/electron/workflowAgent/interaction/pendingInteractions";
import { getInteractionMessages } from "@/electron/workflowAgent/interaction/interactionMessages";

export type WorkflowAgentMessage = {
  id: string;
  savedId?: number;
  role: ChatRole;
  text: string;
  isError?: boolean;
  // the user pressed Stop before the agent finished
  isStopped?: boolean;
  timestamp?: number;
  toolCalls?: ToolCallState[];
};

type WorkflowAgentRunInput = Omit<IpcWorkflowAgentRunPayload, "sessionId">;

const createSessionId = () => `wfa_${uid(16)}`;

// what the exploration browser is doing
export type WorkflowAgentBrowserActivity = {
  isOpen: boolean;
  url?: string;
  steps: {
    intent: string;
    ok: boolean;
    message?: string;
    skipped?: boolean;
  }[];
  pickHint?: string;
};

const MAX_BROWSER_STEPS = 50;

const reduceBrowserActivity = (
  current: WorkflowAgentBrowserActivity | null,
  event: BrowserEvent,
): WorkflowAgentBrowserActivity => {
  const activity: WorkflowAgentBrowserActivity = current || {
    isOpen: false,
    steps: [],
  };
  if (event.type === BrowserEventType.SESSION_STARTED) {
    return { ...activity, isOpen: true, url: event.url, pickHint: undefined };
  }
  if (event.type === BrowserEventType.SESSION_ENDED) {
    return { ...activity, isOpen: false, pickHint: undefined };
  }
  if (event.type === BrowserEventType.OBSERVE) {
    return { ...activity, url: event.url };
  }
  if (event.type === BrowserEventType.PICK) {
    return { ...activity, pickHint: event.hint };
  }
  const steps = [
    ...activity.steps,
    {
      intent: event.intent,
      ok: event.ok,
      message: event.message,
      skipped: event.skipped,
    },
  ].slice(-MAX_BROWSER_STEPS);
  return { ...activity, steps, pickHint: undefined };
};

const HISTORY_PAGE_SIZE = 20;
type HistoryCursor = { timestamp: number; id: number };

const mapSavedMessage = (message: any): WorkflowAgentMessage => ({
  id: message?.id ? `saved-${message.id}` : uid(8),
  savedId: message?.id,
  role: message?.role,
  text: message?.text || "",
  isError: Boolean(message?.isError),
  isStopped: Boolean(message?.isStopped),
  timestamp: message?.timestamp,
  toolCalls: Array.isArray(message?.toolCalls) ? message.toolCalls : undefined,
});

// the oldest message of a page: the next older page starts before it
const getHistoryCursor = (
  messages: WorkflowAgentMessage[],
): HistoryCursor | null => {
  const oldest = messages[0];
  if (!oldest?.savedId || !oldest.timestamp) {
    return null;
  }
  return { timestamp: oldest.timestamp, id: oldest.savedId };
};

const useWorkflowAgent = () => {
  const sessionIdRef = useRef(createSessionId());
  const [isRunning, setRunning] = useState(false);
  const [messages, setMessages] = useState<WorkflowAgentMessage[]>([]);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [hasLoadedHistory, setHasLoadedHistory] = useState(false);
  const workflowIdRef = useRef<number | null>(null);
  // the oldest saved message shown: older pages load from before it
  const historyCursorRef = useRef<{ timestamp: number; id: number } | null>(
    null,
  );
  // requests in flight, so a late reply (another workflow, a reset) is ignored
  const historyRequestsRef = useRef<Map<string, "newest" | "older">>(new Map());
  // read by the newest-page reply: a conversation already started stays
  const messageCountRef = useRef(0);
  messageCountRef.current = messages.length;
  const [streamingText, setStreamingText] = useState("");
  const [toolSteps, setToolSteps] = useState<ToolCallState[]>([]);
  // read by the run reply, which attaches the turn's tool calls to the reply
  const toolStepsRef = useRef<ToolCallState[]>([]);
  const [interaction, setInteraction] = useState<InteractionRequest | null>(
    null,
  );
  const [proposal, setProposal] = useState<ProposalPayload | null>(null);
  const [browserActivity, setBrowserActivity] =
    useState<WorkflowAgentBrowserActivity | null>(null);
  const [turnUsage, setTurnUsage] = useState<TurnUsage>(null);
  const [modelReady, setModelReady] = useState<{
    ready: boolean;
    reason?: string;
  } | null>(null);

  useEffect(() => {
    const isCurrentSession = (payload: any) =>
      payload?.sessionId === sessionIdRef.current;
    const unsubscribers = [
      window?.electron?.on(
        MESSAGE.WORKFLOW_AGENT_STREAM_CHUNK,
        (_event: any, payload: any) => {
          if (isCurrentSession(payload)) {
            setStreamingText((text) => text + (payload.chunk || ""));
          }
        },
      ),
      window?.electron?.on(
        MESSAGE.WORKFLOW_AGENT_LLM_USAGE,
        (_event: any, payload: any) => {
          if (isCurrentSession(payload)) {
            setTurnUsage(payload.turnUsage || null);
          }
        },
      ),
      window?.electron?.on(
        MESSAGE.WORKFLOW_AGENT_TOOL_START,
        (_event: any, payload: any) => {
          if (isCurrentSession(payload)) {
            setStreamingText("");
            setToolSteps((steps) => {
              const updated = [
                ...steps,
                {
                  runId: payload.runId || uid(8),
                  toolName: payload.toolName,
                  input: payload.input || {},
                  state: ToolCallStateStatus.RUNNING,
                  startedAt: Date.now(),
                  preamble: payload.preamble || undefined,
                },
              ];
              toolStepsRef.current = updated;
              return updated;
            });
          }
        },
      ),
      window?.electron?.on(
        MESSAGE.WORKFLOW_AGENT_TOOL_COMPLETE,
        (_event: any, payload: any) => {
          if (!isCurrentSession(payload)) {
            return;
          }
          setToolSteps((steps) => {
            let index = steps.findIndex((step) => step.runId === payload.runId);
            if (index === -1) {
              index = steps.findIndex(
                (step) =>
                  step.toolName === payload.toolName &&
                  step.state === ToolCallStateStatus.RUNNING,
              );
            }
            if (index === -1) {
              return steps;
            }
            const updated = [...steps];
            updated[index] = {
              ...updated[index],
              state: payload.state,
              result: payload.result,
              endedAt: Date.now(),
            };
            toolStepsRef.current = updated;
            return updated;
          });
        },
      ),
      window?.electron?.on(
        MESSAGE.WORKFLOW_AGENT_INTERACTION,
        (_event: any, payload: any) => {
          if (isCurrentSession(payload)) {
            setInteraction({
              id: payload.id,
              kind: payload.kind,
              payload: payload.payload,
            });
          }
        },
      ),
      window?.electron?.on(
        MESSAGE.WORKFLOW_AGENT_PROPOSAL,
        (_event: any, payload: any) => {
          if (isCurrentSession(payload)) {
            setProposal(payload.proposal);
          }
        },
      ),
      window?.electron?.on(
        MESSAGE.WORKFLOW_AGENT_BROWSER_EVENT,
        (_event: any, payload: any) => {
          if (isCurrentSession(payload)) {
            setBrowserActivity((current) =>
              reduceBrowserActivity(current, payload.event),
            );
          }
        },
      ),
      window?.electron?.on(
        MESSAGE.WORKFLOW_AGENT_RUN_RES,
        (_event: any, payload: any) => {
          const result = payload?.data;
          if (result && !isCurrentSession(result)) {
            return;
          }
          setRunning(false);
          setInteraction(null);
          setStreamingText("");
          setBrowserActivity(null);
          let text = result?.output || "";
          if (payload?.error) {
            text = payload.error;
          }
          const endedAt = Date.now();
          const toolCalls = toolStepsRef.current.map((step) => {
            if (step.state !== ToolCallStateStatus.RUNNING) {
              return step;
            }
            return {
              ...step,
              state: ToolCallStateStatus.DONE,
              endedAt: step.endedAt || endedAt,
            };
          });
          toolStepsRef.current = [];
          setToolSteps([]);

          if (text || toolCalls.length > 0) {
            setMessages((list) => [
              ...list,
              {
                id: uid(8),
                role: ChatRole.AI,
                text,
                isError: Boolean(result?.isError || payload?.error),
                isStopped: Boolean(result?.stopped),
                timestamp: Date.now(),
                toolCalls,
              },
            ]);
          }
        },
      ),
      window?.electron?.on(
        MESSAGE.WORKFLOW_AGENT_LOAD_CONVERSATION_RES,
        (_event: any, payload: any) => {
          const result = payload?.data;
          const requestKind = historyRequestsRef.current.get(result?.requestId);
          if (!requestKind || !isCurrentSession(result)) {
            return;
          }
          historyRequestsRef.current.delete(result.requestId);
          const saved: WorkflowAgentMessage[] = (result?.messages || []).map(
            mapSavedMessage,
          );
          const hasMore = Boolean(result?.hasMore);

          if (requestKind === "older") {
            setIsLoadingOlder(false);
            setHasOlderMessages(hasMore && saved.length > 0);
            if (saved.length > 0) {
              historyCursorRef.current = getHistoryCursor(saved);
              setMessages((list) => [...saved, ...list]);
            }
            return;
          }

          setHasLoadedHistory(true);
          if (messageCountRef.current > 0) {
            return;
          }
          historyCursorRef.current = getHistoryCursor(saved);
          setHasOlderMessages(hasMore && Boolean(historyCursorRef.current));
          setMessages((list) => {
            if (list.length > 0) {
              return list;
            }
            return saved;
          });
        },
      ),
      window?.electron?.on(
        MESSAGE.WORKFLOW_AGENT_CHECK_READY_RES,
        (_event: any, payload: any) => {
          setModelReady({
            ready: Boolean(payload?.data?.modelReady),
            reason: payload?.data?.reason,
          });
        },
      ),
    ];
    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe?.());
    };
  }, []);

  const checkReady = useCallback(() => {
    window?.electron?.send(MESSAGE.WORKFLOW_AGENT_CHECK_READY, {});
  }, []);

  const loadConversation = useCallback((workflowId: number) => {
    workflowIdRef.current = workflowId;
    const requestId = crypto.randomUUID();
    historyRequestsRef.current.set(requestId, "newest");
    window?.electron?.send(MESSAGE.WORKFLOW_AGENT_LOAD_CONVERSATION, {
      sessionId: sessionIdRef.current,
      workflowId,
      limit: HISTORY_PAGE_SIZE,
      requestId,
    });
  }, []);

  const loadOlderMessages = useCallback(() => {
    const cursor = historyCursorRef.current;
    const workflowId = workflowIdRef.current;
    if (
      isLoadingOlder ||
      !hasOlderMessages ||
      !cursor ||
      !workflowId ||
      historyRequestsRef.current.size > 0
    ) {
      return;
    }
    setIsLoadingOlder(true);
    const requestId = crypto.randomUUID();
    historyRequestsRef.current.set(requestId, "older");

    window?.electron?.send(MESSAGE.WORKFLOW_AGENT_LOAD_CONVERSATION, {
      sessionId: sessionIdRef.current,
      workflowId,
      before: cursor,
      limit: HISTORY_PAGE_SIZE,
      requestId,
    });
  }, [isLoadingOlder, hasOlderMessages]);

  const run = useCallback((input: WorkflowAgentRunInput) => {
    setRunning(true);
    setTurnUsage(null);
    setStreamingText("");
    setToolSteps([]);
    toolStepsRef.current = [];
    setProposal(null);
    setInteraction(null);
    setBrowserActivity(null);
    setMessages((list) => [
      ...list,
      {
        id: uid(8),
        role: ChatRole.HUMAN,
        text: input.input,
        timestamp: Date.now(),
      },
    ]);
    window?.electron?.send(MESSAGE.WORKFLOW_AGENT_RUN, {
      ...input,
      sessionId: sessionIdRef.current,
    });
  }, []);

  const answer = (value: unknown) => {
    if (!interaction) {
      return;
    }
    const answeredMessages = getInteractionMessages(interaction, value).map(
      (message): WorkflowAgentMessage => ({
        ...message,
        id: uid(8),
        timestamp: Date.now(),
      }),
    );
    setMessages((list) => [...list, ...answeredMessages]);
    setInteraction(null);

    window?.electron?.send(MESSAGE.WORKFLOW_AGENT_ANSWER, {
      sessionId: sessionIdRef.current,
      interactionId: interaction.id,
      answer: value,
    });
  };

  const reply = (text: string) => {
    if (interaction?.kind === InteractionKind.ASK_USER) {
      answer({ answer: text });
      return;
    }
    answer({ decision: PlanDecision.EDIT, comment: text });
  };

  const updateCanvas = useCallback((canvas: { nodes: any[]; edges: any[] }) => {
    window?.electron?.send(MESSAGE.WORKFLOW_AGENT_CANVAS_UPDATE, {
      sessionId: sessionIdRef.current,
      canvas,
    });
  }, []);

  const stop = useCallback(() => {
    window?.electron?.send(MESSAGE.WORKFLOW_AGENT_STOP, {
      sessionId: sessionIdRef.current,
    });
  }, []);

  const clearProposal = useCallback(() => {
    setProposal(null);
  }, []);

  const reset = useCallback((workflowIdToClearChat?: number) => {
    window?.electron?.send(MESSAGE.WORKFLOW_AGENT_RESET, {
      sessionId: sessionIdRef.current,
      workflowIdToClearChat,
    });
    sessionIdRef.current = createSessionId();
    setRunning(false);
    setMessages([]);
    // a new conversation: nothing older to load, late replies are ignored
    historyRequestsRef.current.clear();
    historyCursorRef.current = null;
    setHasOlderMessages(false);
    setIsLoadingOlder(false);
    setHasLoadedHistory(true);
    setStreamingText("");
    setToolSteps([]);
    toolStepsRef.current = [];
    setInteraction(null);
    setProposal(null);
    setBrowserActivity(null);
    setTurnUsage(null);
  }, []);

  useEffect(() => {
    return () => {
      window?.electron?.send(MESSAGE.WORKFLOW_AGENT_RESET, {
        sessionId: sessionIdRef.current,
      });
    };
  }, []);

  return {
    isRunning,
    messages,
    hasOlderMessages,
    isLoadingOlder,
    hasLoadedHistory,
    loadOlderMessages,
    streamingText,
    toolSteps,
    interaction,
    proposal,
    browserActivity,
    modelReady,
    turnUsage,
    checkReady,
    loadConversation,
    run,
    answer,
    reply,
    updateCanvas,
    stop,
    reset,
    clearProposal,
  };
};

export { useWorkflowAgent };
