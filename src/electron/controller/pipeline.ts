import { pipelineDB } from "@/electron/database/pipeline";
import { MESSAGE } from "@/electron/constant";
import { workflowManager } from "@/electron/simulator/workflow";
import { runCoordinator } from "@/electron/schedule/runCoordinator";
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
import { onIpc } from "./helpers";

export const runPipelineController = () => {
  onIpc<IpcGetListPipelinePayload>(
    MESSAGE.GET_LIST_PIPELINE,
    MESSAGE.GET_LIST_PIPELINE_RES,
    async (event, payload) => {
      const { page, pageSize, searchText, sortBy, workflowId } = payload;

      const [res] = await pipelineDB.getListPipeline(
        page,
        pageSize,
        searchText,
        sortBy,
        workflowId,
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
        const [pipeline] = await pipelineDB.getOnePipeline(pipelineId);
        if (!pipeline) {
          continue;
        }

        for (const job of pipeline.listStep || []) {
          if (!job?.workflowId || !job?.campaignId) {
            continue;
          }
          const workflow = await workflowManager.getWorkflow(
            job.workflowId,
            job.campaignId,
            pipelineId,
          );
          await workflow.stopWorkflow();
          workflowManager.clearWorkflow(
            job.workflowId,
            job.campaignId,
            pipelineId,
          );
        }
      }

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
      const { pipelineId, campaignId, encryptKey } = payload;
      const outcome = await runCoordinator.runPipeline(
        pipelineId,
        campaignId,
        encryptKey,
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
