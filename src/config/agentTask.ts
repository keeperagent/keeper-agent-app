import { AgentTaskPriority, AgentTaskStatus } from "@/electron/type";
import { getDropAction } from "@/electron/service/agentTask/rule";

export type IAgentTaskColumnConfig = {
  key: AgentTaskStatus; // a card dropped here gets this status
  listStatus: AgentTaskStatus[];
  labelKey: string;
};

export const AGENT_TASK_COLUMNS: IAgentTaskColumnConfig[] = [
  {
    key: AgentTaskStatus.INIT,
    listStatus: [AgentTaskStatus.INIT, AgentTaskStatus.PAUSED],
    labelKey: "agentTaskColumnInit",
  },
  {
    key: AgentTaskStatus.IN_PROGRESS,
    listStatus: [AgentTaskStatus.IN_PROGRESS],
    labelKey: "agentTaskColumnInProgress",
  },
  {
    key: AgentTaskStatus.DONE,
    listStatus: [AgentTaskStatus.DONE],
    labelKey: "agentTaskColumnDone",
  },
  {
    key: AgentTaskStatus.FAILED,
    listStatus: [AgentTaskStatus.FAILED],
    labelKey: "agentTaskColumnFailed",
  },
  {
    key: AgentTaskStatus.CANCELLED,
    listStatus: [AgentTaskStatus.CANCELLED, AgentTaskStatus.EXPIRED],
    labelKey: "agentTaskColumnCancelled",
  },
];

export const TASK_STATUS_COLOR: Record<AgentTaskStatus, string> = {
  [AgentTaskStatus.INIT]: "#94a3b8",
  [AgentTaskStatus.PAUSED]: "#94a3b8",
  [AgentTaskStatus.IN_PROGRESS]: "#3b82f6",
  [AgentTaskStatus.DONE]: "#22c55e",
  [AgentTaskStatus.FAILED]: "#ef4444",
  [AgentTaskStatus.EXPIRED]: "#f97316",
  [AgentTaskStatus.CANCELLED]: "#94a3b8",
};

export const TASK_PRIORITY_OPTIONS = [
  { label: "Low", value: AgentTaskPriority.LOW },
  { label: "Medium", value: AgentTaskPriority.MEDIUM },
  { label: "High", value: AgentTaskPriority.HIGH },
  { label: "Urgent", value: AgentTaskPriority.URGENT },
];

export const DEFAULT_TASK_TIMEOUT_MINUTES = 30;

export const getTaskColumnKey = (
  status: AgentTaskStatus,
): AgentTaskStatus | undefined =>
  AGENT_TASK_COLUMNS.find((column) => column.listStatus.includes(status))?.key;

// a finished card with no other place to go stays where it is, for example "Done"
export const canDragTask = (status: AgentTaskStatus): boolean =>
  AGENT_TASK_COLUMNS.some(({ key }) => Boolean(getDropAction(status, key)));
