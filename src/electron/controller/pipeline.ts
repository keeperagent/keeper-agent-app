import { pipelineDB } from "@/electron/database/pipeline";
import { pipelineExecutionDB } from "@/electron/database/pipelineExecution";
import { MESSAGE } from "@/electron/constant";
import { runCoordinator } from "@/electron/execution/runCoordinator";
import { scheduleDB } from "@/electron/database/schedule";
import { preferenceService } from "@/electron/service/preference";
import { runManager } from "@/electron/simulator/workflow/runManager";
import {
  IRunningPipeline,
  PipelineExecutionTrigger,
  ScheduleStepTargetType,
} from "@/electron/type";
import type {
  IpcGetListPipelinePayload,
  IpcGetOnePipelinePayload,
  IpcCreatePipelinePayload,
  IpcUpdatePipelinePayload,
  IpcDuplicatePipelinePayload,
  IpcRunPipelinePayload,
  IpcStopPipelinePayload,
  IpcGetPipelineProgressPayload,
  IpcDeletePayload,
} from "@/electron/ipcTypes";
import { findPipelineIdsByStatus } from "@/electron/service/lastRun";
import { onIpc } from "./helpers";

const getListRunningPipeline = async (): Promise<IRunningPipeline[]> => {
  const [listExecution] =
    await pipelineExecutionDB.getRunningPipelineExecutions();
  const listRunningWorkflow = runManager.list();

  return listExecution.map((execution) => {
    const progress = runCoordinator.getPipelineProgress(
      execution.pipelineId!,
      execution.campaignId || 0,
    );
    return {
      pipelineExecutionId: execution.id!,
      pipelineId: execution.pipelineId!,
      pipelineName: execution.pipeline?.name || "",
      startedAt: execution.startedAt || 0,
      stepIndex: progress?.stepIndex,
      totalSteps: progress?.totalSteps,
      isWaiting: listRunningWorkflow.some(
        (running) =>
          running.pipelineExecutionId === execution.id &&
          Boolean(running.isWaiting),
      ),
    };
  });
};

export const runPipelineController = () => {
  onIpc(
    MESSAGE.GET_PIPELINE_STATS,
    MESSAGE.GET_PIPELINE_STATS_RES,
    async (event, _payload) => {
      const [preference] = await preferenceService.getOnePreference();
      const [runStats, statsError] =
        await pipelineExecutionDB.getPipelineRunStats();
      const [nextRun, nextRunError] = await scheduleDB.getNextRun(
        ScheduleStepTargetType.PIPELINE,
      );
      const error = statsError || nextRunError;
      if (!runStats || error) {
        event.reply(MESSAGE.GET_PIPELINE_STATS_RES, {
          error: error?.message || "Can not get pipeline stats",
        });
        return;
      }

      const listRunning = await getListRunningPipeline();
      event.reply(MESSAGE.GET_PIPELINE_STATS_RES, {
        data: {
          ...runStats,
          listRunning,
          nextRun,
          isScheduleStopped: Boolean(preference?.isStopAllSchedule),
        },
      });
    },
  );

  onIpc<IpcGetListPipelinePayload>(
    MESSAGE.GET_LIST_PIPELINE,
    MESSAGE.GET_LIST_PIPELINE_RES,
    async (event, payload) => {
      const { page, pageSize, searchText, sortBy, workflowId, status } =
        payload;
      const listMatchId = status
        ? await findPipelineIdsByStatus(status)
        : undefined;

      const [res] = await pipelineDB.getListPipeline(
        page,
        pageSize,
        searchText,
        sortBy,
        workflowId,
        listMatchId,
      );

      event.reply(MESSAGE.GET_LIST_PIPELINE_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcGetOnePipelinePayload>(
    MESSAGE.GET_ONE_PIPELINE,
    MESSAGE.GET_ONE_PIPELINE_RES,
    async (event, payload) => {
      const { pipelineId } = payload;

      const [pipeline] = await pipelineDB.getOnePipeline(pipelineId);

      event.reply(MESSAGE.GET_ONE_PIPELINE_RES, {
        data: pipeline,
      });
    },
  );

  onIpc<IpcCreatePipelinePayload>(
    MESSAGE.CREATE_PIPELINE,
    MESSAGE.CREATE_PIPELINE_RES,
    async (event, payload) => {
      const { data } = payload;

      const [res, err] = await pipelineDB.createPipeline(data);

      event.reply(MESSAGE.CREATE_PIPELINE_RES, {
        data: res,
        error: err?.message,
      });
    },
  );

  onIpc<IpcUpdatePipelinePayload>(
    MESSAGE.UPDATE_PIPELINE,
    MESSAGE.UPDATE_PIPELINE_RES,
    async (event, payload) => {
      const { data } = payload;

      const [res, err] = await pipelineDB.updatePipeline(data);

      event.reply(MESSAGE.UPDATE_PIPELINE_RES, {
        data: res,
        error: err?.message,
      });
    },
  );

  onIpc<IpcDuplicatePipelinePayload>(
    MESSAGE.DUPLICATE_PIPELINE,
    MESSAGE.DUPLICATE_PIPELINE_RES,
    async (event, payload) => {
      const { pipelineId } = payload;

      const [res, err] = await pipelineDB.duplicatePipeline(pipelineId);

      event.reply(MESSAGE.DUPLICATE_PIPELINE_RES, {
        data: res,
        error: err?.message,
      });
    },
  );

  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_PIPELINE,
    MESSAGE.DELETE_PIPELINE_RES,
    async (event, payload) => {
      const { data } = payload;

      for (const pipelineId of data) {
        await runCoordinator.stopAllRunsOfPipeline(pipelineId);
      }

      await pipelineExecutionDB.deleteBy({ listPipelineId: data });
      const err = await pipelineDB.deletePipeline(data);
      event.reply(MESSAGE.DELETE_PIPELINE_RES, {
        error: err?.message,
      });
    },
  );

  onIpc<IpcRunPipelinePayload>(
    MESSAGE.RUN_PIPELINE_NOW,
    MESSAGE.RUN_PIPELINE_NOW_RES,
    async (event, payload) => {
      const { pipelineId, campaignId, encryptKey, isRerun } = payload;
      const outcome = await runCoordinator.runPipeline(
        pipelineId,
        campaignId,
        encryptKey,
        isRerun
          ? PipelineExecutionTrigger.RERUN
          : PipelineExecutionTrigger.MANUAL,
      );
      event.reply(MESSAGE.RUN_PIPELINE_NOW_RES, {
        error: outcome.started
          ? null
          : outcome.reason || "Could not start pipeline",
      });
    },
  );

  onIpc(
    MESSAGE.GET_RUNNING_PIPELINE_IDS,
    MESSAGE.GET_RUNNING_PIPELINE_IDS_RES,
    async (event) => {
      event.reply(MESSAGE.GET_RUNNING_PIPELINE_IDS_RES, {
        data: runCoordinator.getRunningPipelineIds(),
      });
    },
  );

  onIpc<IpcStopPipelinePayload>(
    MESSAGE.STOP_PIPELINE,
    MESSAGE.STOP_PIPELINE_RES,
    async (event, payload) => {
      const { pipelineId, campaignId } = payload;
      await runCoordinator.stopPipeline(pipelineId, campaignId);
      event.reply(MESSAGE.STOP_PIPELINE_RES, {});
    },
  );

  onIpc<IpcGetPipelineProgressPayload>(
    MESSAGE.GET_PIPELINE_PROGRESS,
    MESSAGE.GET_PIPELINE_PROGRESS_RES,
    async (event, payload) => {
      const { pipelineId, campaignId } = payload;
      event.reply(MESSAGE.GET_PIPELINE_PROGRESS_RES, {
        data: runCoordinator.getPipelineProgress(pipelineId, campaignId),
      });
    },
  );
};
