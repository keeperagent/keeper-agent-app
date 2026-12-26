import { useEffect, useState } from "react";
import { message } from "antd";
import { MESSAGE } from "@/electron/constant";
import { IPipelineExecution } from "@/electron/type";
import { actSaveGetListPipelineExecution } from "@/redux/pipelineExecution";
import type {
  IpcGetListPipelineExecutionPayload,
  IpcIdPayload,
} from "@/electron/ipcTypes";
import { useIpcAction } from "./useIpcAction";

const useGetListPipelineExecution = () => {
  const { execute: getListPipelineExecution, loading } =
    useIpcAction<IpcGetListPipelineExecutionPayload>(
      MESSAGE.GET_LIST_PIPELINE_EXECUTION,
      MESSAGE.GET_LIST_PIPELINE_EXECUTION_RES,
      {
        onSuccess: (payload: any, dispatch) =>
          dispatch(actSaveGetListPipelineExecution(payload?.data)),
        onError: (error) => message.error(error),
      },
    );
  return { getListPipelineExecution, loading };
};

const useGetOnePipelineExecution = () => {
  const [execution, setExecution] = useState<IPipelineExecution | null>(null);
  const { execute, loading } = useIpcAction<IpcIdPayload>(
    MESSAGE.GET_ONE_PIPELINE_EXECUTION,
    MESSAGE.GET_ONE_PIPELINE_EXECUTION_RES,
    {
      onSuccess: (payload: any) => setExecution(payload?.data || null),
      onError: (error) => message.error(error),
    },
  );
  const getOnePipelineExecution = (id: number) => execute({ id });
  return { execution, loading, getOnePipelineExecution };
};

const useDeletePipelineExecution = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.DELETE_PIPELINE_EXECUTION,
    MESSAGE.DELETE_PIPELINE_EXECUTION_RES,
    {
      onError: (error) => message.error(error),
    },
  );
  const deletePipelineExecution = (listId: number[]) =>
    execute({ data: listId });
  return { deletePipelineExecution, loading, isSuccess };
};

const useOnExecutionUpdated = (
  onUpdated: (listPipelineExecutionId: number[]) => void,
) => {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const pendingPipelineExecutionIds = new Set<number>();
    const handler = (_event: any, payload: any) => {
      const pipelineExecutionId = payload?.data?.pipelineExecutionId;
      if (pipelineExecutionId) {
        pendingPipelineExecutionIds.add(pipelineExecutionId);
      }
      if (timer) {
        return;
      }
      timer = setTimeout(() => {
        timer = null;
        const listPipelineExecutionId = Array.from(pendingPipelineExecutionIds);
        pendingPipelineExecutionIds.clear();
        onUpdated(listPipelineExecutionId);
      }, 500);
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.EXECUTION_UPDATED,
      handler,
    );
    return () => {
      unsubscribe?.();
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [onUpdated]);
};

export {
  useGetListPipelineExecution,
  useGetOnePipelineExecution,
  useDeletePipelineExecution,
  useOnExecutionUpdated,
};
