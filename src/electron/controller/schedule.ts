import { MESSAGE } from "@/electron/constant";
import { scheduleDB } from "@/electron/database/schedule";
import { pipelineExecutionDB } from "@/electron/database/pipelineExecution";
import { scheduleTrigger } from "@/electron/schedule/scheduleTrigger";
import { runCoordinator } from "@/electron/execution/runCoordinator";
import type {
  IpcGetListSchedulePayload,
  IpcGetListScheduleRunPayload,
  IpcCreateSchedulePayload,
  IpcUpdateSchedulePayload,
  IpcDeletePayload,
} from "@/electron/ipcTypes";
import type { IRunningSchedule } from "@/electron/type";
import { preferenceService } from "@/electron/service/preference";
import { runManager } from "@/electron/simulator/workflow/runManager";
import { findScheduleIdsByStatus } from "@/electron/service/lastRun";
import { getListScheduleRun } from "@/electron/service/scheduleRun";
import { onIpc } from "./helpers";

const getListRunningSchedule = async (): Promise<IRunningSchedule[]> => {
  const listSchedule = await scheduleDB.getListRunningSchedule(
    runCoordinator.getRunningScheduleIds(),
  );
  const listRunningWorkflow = runManager.list();
  return listSchedule.map((schedule) => ({
    ...schedule,
    isWaiting: listRunningWorkflow.some(
      (running) =>
        running.scheduleId === schedule.scheduleId &&
        Boolean(running.isWaiting),
    ),
  }));
};

export const runScheduleController = () => {
  onIpc(
    MESSAGE.GET_SCHEDULE_STATS,
    MESSAGE.GET_SCHEDULE_STATS_RES,
    async (event, _payload) => {
      const [preference] = await preferenceService.getOnePreference();
      const [runStats, statsError] =
        await pipelineExecutionDB.getScheduleRunStats();
      const [nextSchedule, nextError] = await scheduleDB.getNextSchedule();
      const error = statsError || nextError;
      if (!runStats || error) {
        event.reply(MESSAGE.GET_SCHEDULE_STATS_RES, {
          error: error?.message || "Can not get schedule stats",
        });
        return;
      }

      const listRunning = await getListRunningSchedule();
      const pausedCount = await scheduleDB.countPausedSchedule();
      event.reply(MESSAGE.GET_SCHEDULE_STATS_RES, {
        data: {
          ...runStats,
          listRunning,
          nextSchedule,
          pausedCount,
          isScheduleStopped: Boolean(preference?.isStopAllSchedule),
        },
      });
    },
  );

  onIpc<IpcGetListSchedulePayload>(
    MESSAGE.GET_LIST_SCHEDULE,
    MESSAGE.GET_LIST_SCHEDULE_RES,
    async (event, payload) => {
      const { page, pageSize, searchText, sortBy, scheduleId, status } =
        payload;
      const listMatchId = status
        ? await findScheduleIdsByStatus(status)
        : undefined;

      const [res] = await scheduleDB.getListSchedule(
        page,
        pageSize,
        searchText,
        sortBy,
        scheduleId,
        listMatchId,
      );

      event.reply(MESSAGE.GET_LIST_SCHEDULE_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcGetListScheduleRunPayload>(
    MESSAGE.GET_LIST_SCHEDULE_RUN,
    MESSAGE.GET_LIST_SCHEDULE_RUN_RES,
    async (event, payload) => {
      const { startTime, endTime } = payload;
      const [listRun, err] = await getListScheduleRun(startTime, endTime);

      event.reply(MESSAGE.GET_LIST_SCHEDULE_RUN_RES, {
        data: { startTime, listRun },
        error: err?.message,
      });
    },
  );

  onIpc<IpcCreateSchedulePayload>(
    MESSAGE.CREATE_SCHEDULE,
    MESSAGE.CREATE_SCHEDULE_RES,
    async (event, payload) => {
      const { data } = payload;

      const [res, err] = await scheduleDB.createSchedule(data);
      if (res) {
        scheduleTrigger.register(res);
      }

      event.reply(MESSAGE.CREATE_SCHEDULE_RES, {
        data: res,
        error: err?.message,
      });
    },
  );

  onIpc<IpcUpdateSchedulePayload>(
    MESSAGE.UPDATE_SCHEDULE,
    MESSAGE.UPDATE_SCHEDULE_RES,
    async (event, payload) => {
      const { data } = payload;

      const [res, err] = await scheduleDB.updateSchedule(data);

      if (res) {
        scheduleTrigger.reschedule(res);
      }

      event.reply(MESSAGE.UPDATE_SCHEDULE_RES, {
        data: res,
        error: err?.message,
      });
    },
  );

  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_SCHEDULE,
    MESSAGE.DELETE_SCHEDULE_RES,
    async (event, payload) => {
      const { data } = payload;

      for (const scheduleId of data) {
        const [schedule] = await scheduleDB.getOneSchedule(scheduleId);
        if (!schedule) {
          continue;
        }

        scheduleTrigger.unregister(scheduleId);
      }

      await pipelineExecutionDB.deleteBy({ listScheduleId: data });
      const err = await scheduleDB.deleteSchedule(data);
      event.reply(MESSAGE.DELETE_SCHEDULE_RES, {
        error: err?.message,
      });
    },
  );

  onIpc<{ scheduleId: number }>(
    MESSAGE.RUN_SCHEDULE_NOW,
    MESSAGE.RUN_SCHEDULE_NOW_RES,
    async (event, payload) => {
      const outcome = await runCoordinator.startScheduleNow(payload.scheduleId);
      event.reply(MESSAGE.RUN_SCHEDULE_NOW_RES, {
        error: outcome.started
          ? null
          : outcome.reason || "Could not start schedule",
      });
    },
  );

  onIpc(
    MESSAGE.GET_RUNNING_AGENT_SCHEDULE,
    MESSAGE.GET_RUNNING_AGENT_SCHEDULE_RES,
    async (event) => {
      event.reply(MESSAGE.GET_RUNNING_AGENT_SCHEDULE_RES, {
        data: runCoordinator.getRunningScheduleIds(),
      });
    },
  );
};
