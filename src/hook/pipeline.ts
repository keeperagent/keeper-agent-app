import { useEffect, useState } from "react";
import { message } from "antd";
import { useDispatch } from "react-redux";
import { MESSAGE } from "@/electron/constant";
import {
  actSaveCreatePipeline,
  actSaveUpdatePipeline,
  actSaveGetListPipeline,
  actSetRunningPipelineIds,
  actSaveSelectedPipeline,
  actSetModalOpen,
} from "@/redux/pipeline";
import type {
  IpcGetListPipelinePayload,
  IpcRunPipelinePayload,
  IpcStopPipelinePayload,
  IpcGetPipelineProgressPayload,
} from "@/electron/ipcTypes";
import { IPipeline, IPipelineStats } from "@/electron/type";
import { useIpcAction } from "./useIpcAction";
import { useTranslation } from "./useTranslation";

const useCreatePipeline = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.CREATE_PIPELINE,
    MESSAGE.CREATE_PIPELINE_RES,
    {
      onSuccess: (payload, dispatch) => {
        dispatch(actSaveCreatePipeline(payload.data));
      },
      onError: (errorMsg) => {
        message.error(errorMsg);
      },
    },
  );
  const createPipeline = (data: IPipeline) => execute({ data });
  return { createPipeline, loading, isSuccess };
};

const useUpdatePipeline = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.UPDATE_PIPELINE,
    MESSAGE.UPDATE_PIPELINE_RES,
    {
      onSuccess: (payload, dispatch) => {
        dispatch(actSaveUpdatePipeline(payload.data));
      },
      onError: (errorMsg) => {
        message.error(errorMsg);
      },
    },
  );
  const updatePipeline = (data: IPipeline) => execute({ data });
  return { updatePipeline, loading, isSuccess };
};

const useGetPipelineStats = () => {
  const [data, setData] = useState<IPipelineStats | null>(null);
  const { execute, loading } = useIpcAction(
    MESSAGE.GET_PIPELINE_STATS,
    MESSAGE.GET_PIPELINE_STATS_RES,
    {
      onSuccess: (payload: any) => setData(payload?.data || null),
    },
  );
  const getPipelineStats = () => execute({});

  return { data, loading, getPipelineStats };
};

const useGetListPipeline = () => {
  const {
    execute: getListPipeline,
    loading,
    isSuccess,
  } = useIpcAction<IpcGetListPipelinePayload>(
    MESSAGE.GET_LIST_PIPELINE,
    MESSAGE.GET_LIST_PIPELINE_RES,
    {
      onSuccess: (payload, dispatch) =>
        dispatch(actSaveGetListPipeline(payload?.data)),
    },
  );
  // reload after a run changes, without the loading spinner
  const reloadListPipeline = (payload: IpcGetListPipelinePayload) => {
    window?.electron?.send(MESSAGE.GET_LIST_PIPELINE, payload);
  };
  return { getListPipeline, loading, isSuccess, reloadListPipeline };
};

const useGetOnePipeline = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.GET_ONE_PIPELINE,
    MESSAGE.GET_ONE_PIPELINE_RES,
    {
      onSuccess: (payload, dispatch) =>
        dispatch(actSaveUpdatePipeline(payload?.data)),
    },
  );
  const getOnePipeline = (pipelineId: number) => execute({ pipelineId });
  return { getOnePipeline, loading, isSuccess };
};

const useOpenPipelineById = () => {
  const { execute } = useIpcAction(
    MESSAGE.GET_ONE_PIPELINE,
    MESSAGE.GET_ONE_PIPELINE_RES,
    {
      onSuccess: (payload, dispatch) => {
        if (!payload?.data) {
          return;
        }
        dispatch(actSaveSelectedPipeline(payload.data));
        dispatch(actSetModalOpen(true));
      },
    },
  );
  const openPipelineById = (pipelineId: number) => execute({ pipelineId });
  return { openPipelineById };
};

const useDeletePipeline = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.DELETE_PIPELINE,
    MESSAGE.DELETE_PIPELINE_RES,
    {
      onError: (errorMsg) => {
        message.error(errorMsg);
      },
    },
  );
  const deletePipeline = (listId: number[]) => execute({ data: listId });
  return { deletePipeline, loading, isSuccess };
};

const useDuplicatePipeline = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.DUPLICATE_PIPELINE,
    MESSAGE.DUPLICATE_PIPELINE_RES,
    {
      onSuccess: (payload, dispatch) => {
        dispatch(actSaveCreatePipeline(payload.data));
      },
      onError: (errorMsg) => {
        message.error(errorMsg);
      },
    },
  );
  const duplicatePipeline = (pipelineId: number) => execute({ pipelineId });
  return { duplicatePipeline, loading, isSuccess };
};

const useRunPipelineNow = () => {
  const { translate } = useTranslation();
  const { execute, loading } = useIpcAction<IpcRunPipelinePayload>(
    MESSAGE.RUN_PIPELINE_NOW,
    MESSAGE.RUN_PIPELINE_NOW_RES,
    {
      onSuccess: () => {
        message.success(translate("pipeline.triggeredBackground"));
      },
      onError: (errorMsg) => {
        message.error(errorMsg);
      },
    },
  );
  const runPipelineNow = (
    pipelineId: number,
    campaignId: number,
    encryptKey?: string,
    isRerun?: boolean,
  ) => execute({ pipelineId, campaignId, encryptKey, isRerun });
  return { runPipelineNow, loading };
};

const useStopPipeline = () => {
  const { execute, loading } = useIpcAction<IpcStopPipelinePayload>(
    MESSAGE.STOP_PIPELINE,
    MESSAGE.STOP_PIPELINE_RES,
  );
  const stopPipeline = (pipelineId: number, campaignId: number) =>
    execute({ pipelineId, campaignId });
  return { stopPipeline, loading };
};

type IPipelineProgress = {
  stepIndex: number;
  totalSteps: number;
  currentStepId?: number;
} | null;

const useGetPipelineProgress = () => {
  const [progress, setProgress] = useState<IPipelineProgress>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      setProgress(payload?.data || null);
      setLoading(false);
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.GET_PIPELINE_PROGRESS_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const getPipelineProgress = (pipelineId: number, campaignId: number) => {
    setLoading(true);
    window?.electron?.send(MESSAGE.GET_PIPELINE_PROGRESS, {
      pipelineId,
      campaignId,
    } as IpcGetPipelineProgressPayload);
  };

  return { getPipelineProgress, progress, loading };
};

const useGetRunningPipelineIds = () => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      dispatch(actSetRunningPipelineIds(payload?.data || []));
      setLoading(false);
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.GET_RUNNING_PIPELINE_IDS_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const getRunningPipelineIds = () => {
    setLoading(true);
    window?.electron?.send(MESSAGE.GET_RUNNING_PIPELINE_IDS, {});
  };

  return { getRunningPipelineIds, loading };
};

export {
  useCreatePipeline,
  useUpdatePipeline,
  useGetListPipeline,
  useGetOnePipeline,
  useOpenPipelineById,
  useDeletePipeline,
  useDuplicatePipeline,
  useRunPipelineNow,
  useStopPipeline,
  useGetPipelineProgress,
  useGetPipelineStats,
  useGetRunningPipelineIds,
};
