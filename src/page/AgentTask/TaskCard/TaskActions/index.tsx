import type { MouseEvent, ReactNode } from "react";
import { Popconfirm, Tooltip } from "antd";
import { AgentTaskStatus, IAgentTask } from "@/electron/type";
import {
  CopyIcon,
  DeleteIcon,
  PauseIcon,
  PinIcon,
  PlayIcon,
  ReloadIcon,
} from "@/component/Icon";
import { useTranslation } from "@/hook/useTranslation";
import type { ITaskActions } from "../../useTaskActions";
import { playPin, playRetry } from "./animation";

const LIST_CAN_DUPLICATE = [
  AgentTaskStatus.DONE,
  AgentTaskStatus.FAILED,
  AgentTaskStatus.CANCELLED,
];

type IActionButtonProps = {
  tooltip: string;
  className?: string;
  onClick: (button: HTMLElement) => void;
  children: ReactNode;
};

const ActionButton = (props: IActionButtonProps) => {
  const { tooltip, className = "", onClick, children } = props;

  const onClickButton = (event: MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    onClick(event.currentTarget);
  };

  return (
    <Tooltip title={tooltip}>
      <span
        className={`task-action-btn icon-motion ${className}`}
        onClick={onClickButton}
      >
        {children}
      </span>
    </Tooltip>
  );
};

type IProps = {
  task: IAgentTask;
  actions: ITaskActions;
};

const TaskActions = (props: IProps) => {
  const { task, actions } = props;
  const { translate } = useTranslation();
  const taskId = task.id!;
  const status = task.status!;

  const onClickPin = (button: HTMLElement) => {
    if (task.isPinned) {
      actions.onPin(taskId, false);
      return;
    }
    playPin(button, () => actions.onPin(taskId, true));
  };

  return (
    <div className="task-actions">
      {status === AgentTaskStatus.IN_PROGRESS && (
        <ActionButton
          tooltip={translate("agentTask.pauseTooltip")}
          onClick={() => actions.onPause(taskId)}
        >
          <PauseIcon color="currentColor" />
        </ActionButton>
      )}

      {status === AgentTaskStatus.PAUSED && (
        <ActionButton
          tooltip={translate("agentTask.resumeTooltip")}
          onClick={() => actions.onPlay(taskId)}
        >
          <PlayIcon color="currentColor" />
        </ActionButton>
      )}

      {status === AgentTaskStatus.FAILED && (
        <ActionButton
          tooltip={translate("agentTask.retryTooltip")}
          onClick={(button) => playRetry(button, () => actions.onRetry(taskId))}
        >
          <ReloadIcon color="currentColor" />
        </ActionButton>
      )}

      {LIST_CAN_DUPLICATE.includes(status) && (
        <ActionButton
          tooltip={translate("agentTask.duplicateTooltip")}
          onClick={() => actions.onDuplicate(taskId)}
        >
          <CopyIcon color="currentColor" />
        </ActionButton>
      )}

      <ActionButton
        tooltip={translate(
          task.isPinned ? "agentTask.unpinTooltip" : "agentTask.pinTooltip",
        )}
        className={task.isPinned ? "task-pin--active" : ""}
        onClick={onClickPin}
      >
        <PinIcon
          color={task.isPinned ? "var(--color-primary)" : "currentColor"}
        />
      </ActionButton>

      <Popconfirm
        title={translate("confirmDelete")}
        onConfirm={(event) => {
          event?.stopPropagation();
          actions.onDelete(taskId);
        }}
        onCancel={(event) => {
          event?.stopPropagation();
        }}
        okText={translate("yes")}
        cancelText={translate("no")}
      >
        <span
          className="task-action-btn task-delete icon-motion"
          onClick={(event) => event.stopPropagation()}
        >
          <DeleteIcon color="currentColor" />
        </span>
      </Popconfirm>
    </div>
  );
};

export default TaskActions;
