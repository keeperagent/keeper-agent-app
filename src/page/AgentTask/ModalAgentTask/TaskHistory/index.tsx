import type { CSSProperties } from "react";
import dayjs from "dayjs";
import {
  IAgentTask,
  AgentTaskStatus,
  AgentTaskCreatorType,
} from "@/electron/type";
import { TASK_STATUS_COLOR } from "@/config/agentTask";
import { useTranslation } from "@/hook/useTranslation";
import { formatDurationBetween } from "@/service/util";
import { Wrapper } from "./style";

interface ITaskHistoryEntry {
  status: AgentTaskStatus;
  label: string;
  actor: string;
  message?: string;
  time: number;
}

const getCreatorLabel = (creatorType?: AgentTaskCreatorType): string => {
  switch (creatorType) {
    case AgentTaskCreatorType.MCP:
      return "MCP";
    case AgentTaskCreatorType.AGENT:
      return "Agent";
    default:
      return "You";
  }
};

// not "updateAt" first: it also changes when the user pins a finished card
const getEndTime = (task: IAgentTask): number | undefined =>
  task.completedAt || task.cancelledAt || task.updateAt;

const getTaskDuration = (task: IAgentTask): string | null => {
  if (!task.startedAt) {
    return null;
  }

  const terminalStatuses = [
    AgentTaskStatus.DONE,
    AgentTaskStatus.FAILED,
    AgentTaskStatus.EXPIRED,
    AgentTaskStatus.CANCELLED,
  ];

  if (!terminalStatuses.includes(task.status as AgentTaskStatus)) {
    return null;
  }

  const endTime = getEndTime(task);

  if (!endTime) {
    return null;
  }

  return formatDurationBetween(task.startedAt, endTime);
};

const buildTaskHistory = (task: IAgentTask): ITaskHistoryEntry[] => {
  const entries: ITaskHistoryEntry[] = [];

  entries.push({
    status: AgentTaskStatus.INIT,
    label: "Created",
    actor: getCreatorLabel(task.creatorType),
    time: task.createAt!,
  });

  if (task.startedAt) {
    entries.push({
      status: AgentTaskStatus.IN_PROGRESS,
      label: "Started",
      actor: task.assignedAgent?.name || "Agent",
      time: task.startedAt,
    });
  }

  if (task.status === AgentTaskStatus.DONE && task.completedAt) {
    entries.push({
      status: AgentTaskStatus.DONE,
      label: "Completed",
      actor: task.assignedAgent?.name || "Agent",
      time: task.completedAt,
    });
  } else if (task.status === AgentTaskStatus.FAILED) {
    entries.push({
      status: AgentTaskStatus.FAILED,
      label: "Failed",
      actor: task.assignedAgent?.name || "Agent",
      message: task.errorMessage,
      time: getEndTime(task)!,
    });
  } else if (task.status === AgentTaskStatus.EXPIRED) {
    entries.push({
      status: AgentTaskStatus.EXPIRED,
      label: "Expired",
      actor: "System",
      time: getEndTime(task)!,
    });
  } else if (task.status === AgentTaskStatus.CANCELLED) {
    entries.push({
      status: AgentTaskStatus.CANCELLED,
      label: "Cancelled",
      actor: "You",
      time: getEndTime(task)!,
    });
  }

  return entries;
};

interface TaskHistoryProps {
  task: IAgentTask;
}

export const TaskHistory = ({ task }: TaskHistoryProps) => {
  const { translate } = useTranslation();
  const historyEntries = buildTaskHistory(task);
  const duration = getTaskDuration(task);

  return (
    <Wrapper>
      <div className="history-title">
        {translate("agentTaskHistoryLabel")}
        {duration && (
          <span className="history-duration">
            {translate("agentTask.ranFor")} {duration}
          </span>
        )}
      </div>

      {historyEntries.map((entry, index) => (
        <div className="history-entry" key={index}>
          <div className="history-line-col">
            <span
              className="history-dot"
              style={
                {
                  "--dot-color": TASK_STATUS_COLOR[entry.status],
                } as CSSProperties
              }
            />

            {index < historyEntries.length - 1 && (
              <span className="history-connector" />
            )}
          </div>

          <div className="history-body">
            <div className="history-row">
              <span className="history-label">{entry.label}</span>
              <span className="history-actor">{entry.actor}</span>
              <span className="history-time">
                {dayjs(entry.time).format("MMM D, HH:mm")}
              </span>
            </div>

            {entry.message && (
              <div className="history-message">{entry.message}</div>
            )}
          </div>
        </div>
      ))}
    </Wrapper>
  );
};
