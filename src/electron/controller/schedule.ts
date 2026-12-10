import { Op } from "sequelize";
import { MESSAGE } from "@/electron/constant";
import { scheduleDB } from "@/electron/database/schedule";
import { AppLogModel } from "@/electron/database";
import { workflowManager } from "@/electron/simulator/workflow";
import { agentJobScheduler } from "@/electron/service/agentJobScheduler";
import type {
  IpcGetListSchedulePayload,
  IpcGetOneSchedulePayload,
  IpcCreateSchedulePayload,
  IpcUpdateSchedulePayload,
  IpcDeletePayload,
} from "@/electron/ipcTypes";
import { onIpc } from "./helpers";

export const runScheduleController = () => {
  onIpc<IpcGetListSchedulePayload>(
    MESSAGE.GET_LIST_SCHEDULE,
    MESSAGE.GET_LIST_SCHEDULE_RES,
    async (event, payload) => {
      const { page, pageSize, searchText, sortBy, scheduleId, workflowId } =
        payload;

      const [res] = await scheduleDB.getListSchedule(
        page,
        pageSize,
        searchText,
        sortBy,
        scheduleId,
        undefined,
        workflowId,
      );

      event.reply(MESSAGE.GET_LIST_SCHEDULE_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcGetOneSchedulePayload>(
    MESSAGE.GET_ONE_SCHEDULE,
    MESSAGE.GET_ONE_SCHEDULE_RES,
    async (event, payload) => {
      const { scheduleId } = payload;

      const [schedule] = await scheduleDB.getOneSchedule(scheduleId);

      event.reply(MESSAGE.GET_ONE_SCHEDULE_RES, {
        data: schedule,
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
        agentJobScheduler.register(res);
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
        agentJobScheduler.reschedule(res);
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

        agentJobScheduler.unregister(scheduleId);

        const { listJob = [] } = schedule;
        for (const job of listJob) {
          const workflow = await workflowManager.getWorkflow(
            job?.workflowId || 0,
            job?.campaignId || 0,
            schedule?.id || 0,
          );
          await workflow.stopWorkflow();
          workflowManager.clearWorkflow(
            job?.workflowId || 0,
            job?.campaignId || 0,
            schedule?.id || 0,
          );
        }
      }

      await AppLogModel.destroy({
        where: { scheduleId: { [Op.in]: data } },
      });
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
      const outcome = await agentJobScheduler.runNow(payload.scheduleId);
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
        data: agentJobScheduler.getRunningScheduleIds(),
      });
    },
  );
};
