import { AgentTaskStatus } from "@/electron/type";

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
