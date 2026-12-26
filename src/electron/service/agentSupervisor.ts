// Tracks every running agent: start, stop, timeout and status.
// Always run an agent through `agentSupervisor.start(...)`
import { MESSAGE } from "@/electron/constant";
import { sendToRenderer } from "@/electron/main";
import {
  getAppLimits,
  onAppLimitsChanged,
} from "@/electron/service/limit/appLimits";
import { SlotPool } from "@/electron/service/limit/slotPool";
import { AgentRunType, AgentRunStatus, AgentStopReason } from "@/electron/type";

export type AgentRunInfo = {
  key: string;
  type: AgentRunType;
  status: AgentRunStatus;
};

export type AgentSupervisorState = {
  runs: AgentRunInfo[];
};

type AgentRunContext = {
  signal: AbortSignal;
  setWaitingForUser: (isWaiting: boolean) => void;
  onStop: (cleanup: () => void) => void;
};

type AgentRunOptions<T> = {
  type: AgentRunType;
  key: string;
  timeoutMs?: number;
  execute: (context: AgentRunContext) => Promise<T>;
};

type AgentRun = {
  info: AgentRunInfo;
  abortController: AbortController;
  stopCleanup: (() => void) | null;
};

const LIST_BACKGROUND_TYPE = [
  AgentRunType.AGENT_TASK,
  AgentRunType.SCHEDULED_AGENT,
];

class AgentSupervisor {
  // a stopped run stays here until it has fully ended, so the same chat or
  // task never has two runs at once
  private runs = new Map<string, AgentRun>();

  // chat and the "Run agent" node take no slot
  private backgroundPool = new SlotPool(
    () => getAppLimits().maxBackgroundAgents,
  );

  constructor() {
    onAppLimitsChanged(this.backgroundPool.refresh);
  }

  // @startingCount: tasks that were started but have no slot yet. They count as used,
  // so we don't start more tasks than there are free slots
  hasFreeBackgroundSlot = (startingCount = 0): boolean =>
    this.backgroundPool.isFree(startingCount);

  onBackgroundSlotChanged = (listener: () => void): void => {
    this.backgroundPool.onChange(listener);
  };

  start = async <T>(options: AgentRunOptions<T>): Promise<T> => {
    const { type, key, timeoutMs, execute } = options;
    if (this.runs.has(key)) {
      throw new Error("Run already in progress for this session");
    }

    const run: AgentRun = {
      info: { key, type, status: AgentRunStatus.RUNNING },
      abortController: new AbortController(),
      stopCleanup: null,
    };
    this.runs.set(key, run);
    this.broadcast();

    const slot = LIST_BACKGROUND_TYPE.includes(type)
      ? await this.backgroundPool
          .acquire({ ownerId: key, signal: run.abortController.signal })
          .catch(() => null)
      : null;

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (timeoutMs) {
      timeoutId = setTimeout(() => {
        this.stopByKey(key, AgentStopReason.TIMEOUT);
      }, timeoutMs);
    }

    try {
      return await execute({
        signal: run.abortController.signal,
        setWaitingForUser: (isWaiting) => {
          run.info.status = isWaiting
            ? AgentRunStatus.WAITING_FOR_USER
            : AgentRunStatus.RUNNING;
          this.broadcast();
        },
        onStop: (cleanup) => {
          run.stopCleanup = cleanup;
        },
      });
    } finally {
      clearTimeout(timeoutId);
      this.runs.delete(key);
      slot?.release();
      this.backgroundPool.removeOwner(key);
      this.broadcast();
    }
  };

  stopByKey = (key: string, reason: AgentStopReason): void => {
    const run = this.runs.get(key);
    if (!run || run.abortController.signal.aborted) {
      return;
    }
    run.abortController.abort(reason);
    this.broadcast();
    run.stopCleanup?.();
  };

  stopAll = (type: AgentRunType, reason: AgentStopReason): void => {
    for (const { info } of Array.from(this.runs.values())) {
      if (info.type === type) {
        this.stopByKey(info.key, reason);
      }
    }
  };

  // true until the run has fully ended, even after a stop
  isKeyReserved = (key: string): boolean => this.runs.has(key);

  getState = (): AgentSupervisorState => ({
    runs: Array.from(this.runs.values())
      .filter((run) => !run.abortController.signal.aborted)
      .map((run) => run.info),
  });

  private broadcast = (): void => {
    sendToRenderer(MESSAGE.AGENT_SUPERVISOR_CHANGED, this.getState());
  };
}

export const agentSupervisor = new AgentSupervisor();
