// The rules of an agent task: which action is allowed, and what happens to the task.
import {
  AgentTaskAction,
  AgentTaskStatus,
  type IAgentTask,
  type IAgentTaskChange,
} from "@/electron/type";

const { INIT, IN_PROGRESS, PAUSED, DONE, FAILED, CANCELLED, EXPIRED } =
  AgentTaskStatus;

const LIST_ALLOWED_STATUS: Record<AgentTaskAction, AgentTaskStatus[]> = {
  [AgentTaskAction.PLAY]: [PAUSED, CANCELLED, EXPIRED],
  [AgentTaskAction.RETRY]: [FAILED],
  [AgentTaskAction.PAUSE]: [INIT, IN_PROGRESS],
  [AgentTaskAction.CANCEL]: [INIT, PAUSED, IN_PROGRESS],
  [AgentTaskAction.MARK_DONE]: [INIT, PAUSED],
  [AgentTaskAction.MARK_FAILED]: [INIT, PAUSED],
  [AgentTaskAction.EXPIRE]: [INIT, IN_PROGRESS],
  [AgentTaskAction.INTERRUPT]: [IN_PROGRESS],
  [AgentTaskAction.START]: [INIT],
  [AgentTaskAction.RELEASE]: [IN_PROGRESS],
  [AgentTaskAction.AGENT_DONE]: [IN_PROGRESS],
  [AgentTaskAction.AGENT_FAILED]: [IN_PROGRESS],
};

export const LIST_USER_ACTION = [
  AgentTaskAction.PLAY,
  AgentTaskAction.RETRY,
  AgentTaskAction.PAUSE,
  AgentTaskAction.CANCEL,
  AgentTaskAction.MARK_DONE,
  AgentTaskAction.MARK_FAILED,
];

export const LIST_AGENT_ACTION = [
  AgentTaskAction.START,
  AgentTaskAction.RELEASE,
  AgentTaskAction.AGENT_DONE,
  AgentTaskAction.AGENT_FAILED,
];

const LIST_DROP_ACTION: Partial<Record<AgentTaskStatus, AgentTaskAction[]>> = {
  [INIT]: [AgentTaskAction.PLAY, AgentTaskAction.RETRY, AgentTaskAction.PAUSE],
  [DONE]: [AgentTaskAction.MARK_DONE],
  [FAILED]: [AgentTaskAction.MARK_FAILED],
  [CANCELLED]: [AgentTaskAction.CANCEL],
};

export const isActionAllowed = (
  status: AgentTaskStatus,
  action: AgentTaskAction,
): boolean => LIST_ALLOWED_STATUS[action].includes(status);

export const getDropAction = (
  status: AgentTaskStatus,
  columnKey: AgentTaskStatus,
): AgentTaskAction | undefined => {
  if (status === columnKey) {
    return undefined;
  }
  return LIST_DROP_ACTION[columnKey]?.find((action) =>
    isActionAllowed(status, action),
  );
};

// The error of a failed task starts with this when the agent sent money.
// "Retry all" skips these tasks, a new try could send the money again
export const MONEY_SENT_MESSAGE = "A transaction was already sent";

export type IAgentTaskActionInput = {
  data?: IAgentTaskChange; // saved together with the new status
  errorMessage?: string; // only for AGENT_FAILED
  canRetry?: boolean; // only for AGENT_FAILED: false when money was sent
};

const WAITING_AGAIN: IAgentTaskChange = {
  status: INIT,
  claimedAt: null,
  startedAt: null,
  completedAt: null,
  cancelledAt: null,
  errorMessage: null,
};

const PAUSED_AGAIN: IAgentTaskChange = {
  status: PAUSED,
  claimedAt: null,
  startedAt: null,
};

const getFreshDueAt = (task: IAgentTask, now: number): number | null =>
  task.dueAt && task.dueAt > now ? task.dueAt : null;

const getFailedStep = (
  task: IAgentTask,
  input: IAgentTaskActionInput,
  now: number,
): IAgentTaskChange => {
  const retryCount = task.retryCount || 0;
  if (input.canRetry && retryCount < (task.maxRetries || 0)) {
    return { ...WAITING_AGAIN, retryCount: retryCount + 1 };
  }
  return {
    status: FAILED,
    errorMessage: input.errorMessage,
    completedAt: now,
  };
};

const getStep = (
  task: IAgentTask,
  action: AgentTaskAction,
  input: IAgentTaskActionInput,
  now: number,
): IAgentTaskChange => {
  switch (action) {
    case AgentTaskAction.PLAY:
      return { ...WAITING_AGAIN, dueAt: getFreshDueAt(task, now) };
    case AgentTaskAction.RETRY:
      return {
        ...WAITING_AGAIN,
        dueAt: getFreshDueAt(task, now),
        retryCount: 0,
      };
    case AgentTaskAction.PAUSE:
    case AgentTaskAction.INTERRUPT:
      return PAUSED_AGAIN;
    case AgentTaskAction.CANCEL:
      return { status: CANCELLED, cancelledAt: now };
    case AgentTaskAction.EXPIRE:
      return { status: EXPIRED, cancelledAt: now };
    case AgentTaskAction.START:
      return { status: IN_PROGRESS, claimedAt: now, startedAt: now };
    case AgentTaskAction.RELEASE:
      return WAITING_AGAIN;
    case AgentTaskAction.MARK_DONE:
    case AgentTaskAction.AGENT_DONE:
      return { status: DONE, completedAt: now };
    case AgentTaskAction.MARK_FAILED:
      return { status: FAILED, completedAt: now };
    case AgentTaskAction.AGENT_FAILED:
      return getFailedStep(task, input, now);
  }
};

/**
 * What to save after @action, or null when the action is not allowed now.
 * Example: PLAY on a paused task -> { status: INIT, dueAt: null, ... }
 */
export const getNextTaskStep = (
  task: IAgentTask,
  action: AgentTaskAction,
  input: IAgentTaskActionInput = {},
  now = Date.now(),
): IAgentTaskChange | null => {
  if (!task.status || !isActionAllowed(task.status, action)) {
    return null;
  }
  return { ...input.data, ...getStep(task, action, input, now) };
};
