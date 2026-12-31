import { useEffect, useRef, useState } from "react";
import { message } from "antd";
import _ from "lodash";
import { MESSAGE } from "@/electron/constant";
import {
  AgentTaskAction,
  AgentTaskStatus,
  IAgentAnalytics,
  IAgentTask,
  IAgentTaskColumnRequest,
  IAgentTaskExecution,
  IAgentTaskFilter,
} from "@/electron/type";
import {
  actSaveAgentTaskBoard,
  actSaveSelectedTaskDetail,
  actSaveUpdateAgentTask,
} from "@/redux/agentTask";
import type {
  IpcGetAgentTaskBoardPayload,
  IpcGetOneAgentTaskPayload,
  IpcDeleteAllAgentTaskPayload,
  IpcRetryFailedAgentTaskPayload,
  IpcCreateAgentTaskPayload,
  IpcUpdateAgentTaskPayload,
  IpcDeletePayload,
  IpcSendAgentTaskActionPayload,
  IpcRerunAgentTaskPayload,
  IpcGetAgentAnalyticsPayload,
  IpcGetAgentTaskLogPayload,
  IpcGetLiveToolCallsPayload,
} from "@/electron/ipcTypes";
import { useIpcAction } from "./useIpcAction";

const useGetAgentTaskBoard = () => {
  // column key -> id of its newest request, an older answer is ignored
  const newestRequestRef = useRef<Record<string, number>>({});
  const requestIdRef = useRef(0);

  const { execute } = useIpcAction<IpcGetAgentTaskBoardPayload>(
    MESSAGE.GET_AGENT_TASK_BOARD,
    MESSAGE.GET_AGENT_TASK_BOARD_RES,
    {
      onSuccess: (payload: any, dispatch) => {
        const { requestId, data } = payload;
        const column = _.pickBy(
          data.column,
          (_column, key) => newestRequestRef.current[key] === requestId,
        );
        dispatch(actSaveAgentTaskBoard({ ...data, column }));
      },
      onError: (error) => message.error(error),
    },
  );

  const getAgentTaskBoard = (
    listColumn: IAgentTaskColumnRequest[],
    filter: IAgentTaskFilter,
  ) => {
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    listColumn.forEach(({ key }) => {
      newestRequestRef.current[key] = requestId;
    });
    execute({ requestId, listColumn, filter });
  };

  return { getAgentTaskBoard };
};

const useGetSelectedTaskDetail = () => {
  const { execute } = useIpcAction<IpcGetOneAgentTaskPayload>(
    MESSAGE.GET_ONE_AGENT_TASK,
    MESSAGE.GET_ONE_AGENT_TASK_RES,
    {
      onSuccess: (payload: any, dispatch) =>
        dispatch(
          actSaveSelectedTaskDetail({ id: payload.id, task: payload.data }),
        ),
      onError: (error) => message.error(error),
    },
  );

  const getSelectedTaskDetail = (id: number) => execute({ id });

  return { getSelectedTaskDetail };
};

const useCreateAgentTask = () => {
  const { execute, loading, isSuccess } =
    useIpcAction<IpcCreateAgentTaskPayload>(
      MESSAGE.CREATE_AGENT_TASK,
      MESSAGE.CREATE_AGENT_TASK_RES,
      {
        onError: (error) => message.error(error),
      },
    );

  const createAgentTask = (data: Partial<IAgentTask>) => execute({ data });

  return { loading, isSuccess, createAgentTask };
};

const useUpdateAgentTask = () => {
  const { execute, loading, isSuccess } =
    useIpcAction<IpcUpdateAgentTaskPayload>(
      MESSAGE.UPDATE_AGENT_TASK,
      MESSAGE.UPDATE_AGENT_TASK_RES,
      {
        onSuccess: (payload, dispatch) => {
          if (payload?.data) {
            dispatch(actSaveUpdateAgentTask(payload.data));
          }
        },
        onError: (errorMsg) => {
          message.error(errorMsg);
        },
      },
    );

  const updateAgentTask = (
    id: number,
    data: IpcUpdateAgentTaskPayload["data"],
  ) => execute({ id, data });

  return { loading, isSuccess, updateAgentTask };
};

const useDeleteAgentTask = () => {
  const { execute, loading, isSuccess } = useIpcAction<IpcDeletePayload>(
    MESSAGE.DELETE_AGENT_TASK,
    MESSAGE.DELETE_AGENT_TASK_RES,
    {
      onError: (error) => message.error(error),
    },
  );

  const deleteAgentTask = (id: number) => execute({ data: [id] });

  return { loading, isSuccess, deleteAgentTask };
};

const useDeleteAllAgentTask = () => {
  const { execute } = useIpcAction<IpcDeleteAllAgentTaskPayload>(
    MESSAGE.DELETE_ALL_AGENT_TASK,
    MESSAGE.DELETE_ALL_AGENT_TASK_RES,
    { onError: (error) => message.error(error) },
  );

  const deleteAllAgentTask = (
    listStatus: AgentTaskStatus[],
    filter: IAgentTaskFilter,
  ) => execute({ listStatus, filter });

  return { deleteAllAgentTask };
};

const useRetryAllFailedAgentTask = () => {
  const { execute } = useIpcAction<IpcRetryFailedAgentTaskPayload>(
    MESSAGE.RETRY_FAILED_AGENT_TASK,
    MESSAGE.RETRY_FAILED_AGENT_TASK_RES,
    { onError: (error) => message.error(error) },
  );

  const retryAllFailedAgentTask = (filter: IAgentTaskFilter) =>
    execute({ filter });

  return { retryAllFailedAgentTask };
};

// changes the status of a task: play, pause, retry, cancel...
const useSendAgentTaskAction = () => {
  const { execute } = useIpcAction<IpcSendAgentTaskActionPayload>(
    MESSAGE.SEND_AGENT_TASK_ACTION,
    MESSAGE.SEND_AGENT_TASK_ACTION_RES,
    {
      onSuccess: (payload: any, dispatch) => {
        if (payload?.data) {
          dispatch(actSaveUpdateAgentTask(payload.data));
        }
      },
      onError: (error) => message.error(error),
    },
  );

  const sendAgentTaskAction = (id: number, action: AgentTaskAction) =>
    execute({ id, action });

  return { sendAgentTaskAction };
};

const useRerunAgentTask = () => {
  const { execute, loading, isSuccess } =
    useIpcAction<IpcRerunAgentTaskPayload>(
      MESSAGE.RERUN_AGENT_TASK,
      MESSAGE.RERUN_AGENT_TASK_RES,
      {
        onError: (error) => message.error(error),
      },
    );

  const rerunAgentTask = (id: number) => execute({ id });
  return { loading, isSuccess, rerunAgentTask };
};

const useAgentTaskRealtime = (onChanged: () => void) => {
  useEffect(() => {
    const unsubscribe = window?.electron?.on(
      MESSAGE.AGENT_TASK_CHANGED,
      onChanged,
    );
    return () => {
      unsubscribe?.();
    };
  }, [onChanged]);
};

const useGetAgentAnalytics = () => {
  const [analytics, setAnalytics] = useState<IAgentAnalytics | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const { execute, loading } = useIpcAction<IpcGetAgentAnalyticsPayload>(
    MESSAGE.GET_AGENT_ANALYTICS,
    MESSAGE.GET_AGENT_ANALYTICS_RES,
    {
      onSuccess: (payload: any) => {
        setAnalytics(payload?.data || null);
        setIsLoaded(true);
      },
      onError: () => setIsLoaded(true),
    },
  );

  const getAgentAnalytics = (totalDay: number, withUsage: boolean) =>
    execute({ totalDay, withUsage });

  return { loading, isLoaded, analytics, getAgentAnalytics };
};

const useGetAgentTaskLog = () => {
  const [logs, setLogs] = useState<IAgentTaskExecution[]>([]);

  const { execute, loading } = useIpcAction<IpcGetAgentTaskLogPayload>(
    MESSAGE.GET_AGENT_TASK_LOG,
    MESSAGE.GET_AGENT_TASK_LOG_RES,
    {
      onSuccess: (payload: any) => setLogs(payload?.data || []),
    },
  );

  const getAgentTaskLog = (taskId: number) => execute({ taskId });
  return { loading, logs, getAgentTaskLog };
};

const useGetLiveToolCalls = (onSuccess: (data: any[]) => void) => {
  const { execute } = useIpcAction<IpcGetLiveToolCallsPayload>(
    MESSAGE.GET_LIVE_TOOL_CALLS,
    MESSAGE.GET_LIVE_TOOL_CALLS_RES,
    {
      onSuccess: (payload: any) => onSuccess(payload?.data || []),
    },
  );

  const getLiveToolCalls = (taskId: number) => execute({ taskId });
  return { getLiveToolCalls };
};

export {
  useGetAgentTaskBoard,
  useGetSelectedTaskDetail,
  useCreateAgentTask,
  useUpdateAgentTask,
  useDeleteAgentTask,
  useDeleteAllAgentTask,
  useRetryAllFailedAgentTask,
  useSendAgentTaskAction,
  useRerunAgentTask,
  useAgentTaskRealtime,
  useGetAgentAnalytics,
  useGetAgentTaskLog,
  useGetLiveToolCalls,
};
