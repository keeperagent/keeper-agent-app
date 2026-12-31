import { useEffect } from "react";
import { MESSAGE } from "@/electron/constant";
import { IAgentTask } from "@/electron/type";
import { useGetAgentTaskLog } from "@/hook/agentTask";

// what the agents did in every try of the open task, also when it is paused now
export const useTaskLog = (isOpen: boolean, task: IAgentTask | null) => {
  const { logs, loading, getAgentTaskLog } = useGetAgentTaskLog();
  const taskId = task?.id;

  useEffect(() => {
    if (isOpen && taskId) {
      getAgentTaskLog(taskId);
    }
  }, [isOpen, taskId, task?.status]);

  // after a pause the agent needs a moment to end, its log is saved after that
  useEffect(() => {
    if (!isOpen || !taskId) {
      return;
    }
    const unsubscribe = window?.electron?.on(
      MESSAGE.AGENT_TASK_FINISHED,
      (_event: any, payload: { taskId: number }) => {
        if (payload?.taskId === taskId) {
          getAgentTaskLog(taskId);
        }
      },
    );
    return () => {
      unsubscribe?.();
    };
  }, [isOpen, taskId]);

  return {
    logs: logs.filter((log) => log.taskId === taskId),
    isLogLoading: loading,
  };
};
