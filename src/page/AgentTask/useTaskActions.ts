import { AgentTaskAction, IAgentTask, IAgentTaskChange } from "@/electron/type";
import { useDeleteAgentTask, useRerunAgentTask } from "@/hook/agentTask";

export type ITaskActions = {
  onEdit: (task: IAgentTask) => void;
  onPlay: (id: number) => void;
  onPause: (id: number) => void;
  onRetry: (id: number) => void;
  onPin: (id: number, isPinned: boolean) => void;
  onDuplicate: (id: number) => void;
  onDelete: (id: number) => void;
};

type IProps = {
  onEdit: (task: IAgentTask) => void;
  markDuplicate: (id: number) => void;
  updateAgentTask: (id: number, data: IAgentTaskChange) => void;
  sendAgentTaskAction: (id: number, action: AgentTaskAction) => void;
};

export const useTaskActions = ({
  onEdit,
  markDuplicate,
  updateAgentTask,
  sendAgentTaskAction,
}: IProps): ITaskActions => {
  const { deleteAgentTask } = useDeleteAgentTask();
  const { rerunAgentTask } = useRerunAgentTask();

  return {
    onEdit,
    onPlay: (id) => sendAgentTaskAction(id, AgentTaskAction.PLAY),
    onPause: (id) => sendAgentTaskAction(id, AgentTaskAction.PAUSE),
    onRetry: (id) => sendAgentTaskAction(id, AgentTaskAction.RETRY),
    onPin: (id, isPinned) => updateAgentTask(id, { isPinned }),
    onDuplicate: (id) => {
      markDuplicate(id);
      rerunAgentTask(id);
    },
    onDelete: deleteAgentTask,
  };
};
