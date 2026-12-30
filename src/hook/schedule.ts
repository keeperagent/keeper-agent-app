import { useEffect, useState } from "react";
import { message } from "antd";
import { useDispatch } from "react-redux";
import { MESSAGE } from "@/electron/constant";
import {
  actSaveCreateSchedule,
  actSaveUpdateSchedule,
  actSaveGetListSchedule,
  actSetActiveAgentRuns,
} from "@/redux/schedule";
import type {
  IpcGetListSchedulePayload,
  IpcGetListScheduleRunPayload,
} from "@/electron/ipcTypes";
import {
  ISchedule,
  IScheduleRunHistory,
  IScheduleStats,
} from "@/electron/type";
import { useIpcAction } from "./useIpcAction";
import { useTranslation } from "./useTranslation";

const useCreateSchedule = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.CREATE_SCHEDULE,
    MESSAGE.CREATE_SCHEDULE_RES,
    {
      onSuccess: (payload, dispatch) => {
        dispatch(actSaveCreateSchedule(payload.data));
      },
      onError: (errorMsg) => {
        message.error(errorMsg);
      },
    },
  );
  const createSchedule = (data: ISchedule) => execute({ data });
  return { createSchedule, loading, isSuccess };
};

const useUpdateSchedule = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.UPDATE_SCHEDULE,
    MESSAGE.UPDATE_SCHEDULE_RES,
    {
      onSuccess: (payload, dispatch) => {
        dispatch(actSaveUpdateSchedule(payload.data));
      },
      onError: (errorMsg) => {
        message.error(errorMsg);
      },
    },
  );
  const updateSchedule = (data: ISchedule) => execute({ data });
  return { updateSchedule, loading, isSuccess };
};

const useGetScheduleStats = () => {
  const [data, setData] = useState<IScheduleStats | null>(null);
  const { execute, loading } = useIpcAction(
    MESSAGE.GET_SCHEDULE_STATS,
    MESSAGE.GET_SCHEDULE_STATS_RES,
    {
      onSuccess: (payload: any) => setData(payload?.data || null),
    },
  );
  const getScheduleStats = () => execute({});

  return { data, loading, getScheduleStats };
};

const useGetListSchedule = () => {
  const {
    execute: getListSchedule,
    loading,
    isSuccess,
  } = useIpcAction<IpcGetListSchedulePayload>(
    MESSAGE.GET_LIST_SCHEDULE,
    MESSAGE.GET_LIST_SCHEDULE_RES,
    {
      onSuccess: (payload, dispatch) =>
        dispatch(actSaveGetListSchedule(payload?.data)),
    },
  );
  return { getListSchedule, loading, isSuccess };
};

const useGetListScheduleRun = () => {
  const [data, setData] = useState<IScheduleRunHistory | null>(null);
  const { execute: getListScheduleRun, loading } =
    useIpcAction<IpcGetListScheduleRunPayload>(
      MESSAGE.GET_LIST_SCHEDULE_RUN,
      MESSAGE.GET_LIST_SCHEDULE_RUN_RES,
      {
        onSuccess: (payload: any) => setData(payload?.data || null),
      },
    );

  return { data, loading, getListScheduleRun };
};

const useDeleteSchedule = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.DELETE_SCHEDULE,
    MESSAGE.DELETE_SCHEDULE_RES,
    {
      onError: (errorMsg) => {
        message.error(errorMsg);
      },
    },
  );
  const deleteSchedule = (listId: number[]) => execute({ data: listId });
  return { deleteSchedule, loading, isSuccess };
};

const useRunScheduleNow = () => {
  const { translate } = useTranslation();
  const { execute, loading } = useIpcAction(
    MESSAGE.RUN_SCHEDULE_NOW,
    MESSAGE.RUN_SCHEDULE_NOW_RES,
    {
      onSuccess: () => {
        message.success(translate("schedule.triggeredBackground"));
      },
      onError: (errorMsg) => {
        message.error(errorMsg);
      },
    },
  );
  const runScheduleNow = (scheduleId: number) => execute({ scheduleId });
  return { runScheduleNow, loading };
};

const useGetRunningAgentSchedule = () => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      dispatch(actSetActiveAgentRuns(payload?.data || []));
      setLoading(false);
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.GET_RUNNING_AGENT_SCHEDULE_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const getRunningAgentSchedule = () => {
    setLoading(true);
    window?.electron?.send(MESSAGE.GET_RUNNING_AGENT_SCHEDULE, {});
  };

  return { getRunningAgentSchedule, loading };
};

export {
  useCreateSchedule,
  useUpdateSchedule,
  useDeleteSchedule,
  useGetScheduleStats,
  useGetListSchedule,
  useGetListScheduleRun,
  useRunScheduleNow,
  useGetRunningAgentSchedule,
};
