import _ from "lodash";
import { Op } from "sequelize";
import { workflowDB } from "@/electron/database/workflow";
import { campaignDB } from "@/electron/database/campaign";
import { MESSAGE } from "@/electron/constant";
import { exportWorkflow, importWorkflow } from "@/electron/service/workflow";
import { pipelineStepDB } from "@/electron/database/pipelineStep";
import { ICampaign, IWorkflow, ScheduleStepTargetType } from "@/electron/type";
import { pipelineExecutionDB } from "@/electron/database/pipelineExecution";
import { scheduleDB } from "@/electron/database/schedule";
import {
  SORT_BY_LAST_RUN,
  findWorkflowIdsByRun,
} from "@/electron/service/lastRun";
import { preferenceService } from "@/electron/service/preference";
import type {
  IpcGetListWorkflowPayload,
  IpcIdPayload,
  IpcCreateWorkflowPayload,
  IpcUpdateWorkflowPayload,
  IpcDeletePayload,
  IpcExportWorkflowPayload,
  IpcImportWorkflowPayload,
  IpcGetWorkflowOutputPayload,
} from "@/electron/ipcTypes";
import {
  workflowOutputStore,
  toOutputViews,
} from "@/electron/simulator/workflow/output";
import { onIpc } from "./helpers";

export const runWorkflowController = () => {
  onIpc<IpcGetWorkflowOutputPayload>(
    MESSAGE.GET_WORKFLOW_OUTPUT,
    MESSAGE.GET_WORKFLOW_OUTPUT_RES,
    async (event, payload) => {
      const { workflowId, campaignId } = payload;
      const result = workflowOutputStore.getLast(workflowId, campaignId);
      event.reply(MESSAGE.GET_WORKFLOW_OUTPUT_RES, {
        data: toOutputViews(result),
      });
    },
  );

  onIpc(
    MESSAGE.GET_WORKFLOW_STATS,
    MESSAGE.GET_WORKFLOW_STATS_RES,
    async (event, _payload) => {
      const [preference] = await preferenceService.getOnePreference();
      const [runStats, statsError] =
        await pipelineExecutionDB.getWorkflowRunStats();
      const [nextRun, nextRunError] = await scheduleDB.getNextRun(
        ScheduleStepTargetType.WORKFLOW,
      );
      const error = statsError || nextRunError;
      if (!runStats || error) {
        event.reply(MESSAGE.GET_WORKFLOW_STATS_RES, {
          error: error?.message || "Can not get workflow stats",
        });
        return;
      }

      event.reply(MESSAGE.GET_WORKFLOW_STATS_RES, {
        data: {
          ...runStats,
          nextRun,
          isScheduleStopped: Boolean(preference?.isStopAllSchedule),
        },
      });
    },
  );

  onIpc<IpcGetListWorkflowPayload>(
    MESSAGE.GET_LIST_WORKFLOW,
    MESSAGE.GET_LIST_WORKFLOW_RES,
    async (event, payload) => {
      const { page, pageSize, searchText, sortField, groupId, status } =
        payload;
      const isSortByLastRun = sortField?.field === SORT_BY_LAST_RUN;
      const listMatchId =
        status || isSortByLastRun
          ? await findWorkflowIdsByRun(status, sortField)
          : undefined;
      let [res] = await workflowDB.getListWorkflow(
        page,
        pageSize,
        searchText,
        sortField,
        groupId,
        listMatchId,
        isSortByLastRun,
      );

      const listWorkflow = res?.data || [];
      const listWorkflowId =
        listWorkflow?.map((workflow: IWorkflow) => workflow?.id!) || [];
      const [listCampaign] =
        await campaignDB.getListCampaignByWorkflowId(listWorkflowId);
      const mapLastRun =
        await pipelineExecutionDB.getLatestWorkflowRun(listWorkflowId);
      listWorkflow?.forEach((workflow: IWorkflow) => {
        let listCampaignUseWorkflow: ICampaign[] = [];
        listCampaign?.forEach((campaign: ICampaign) => {
          if (campaign?.listWorkflowId?.includes(workflow?.id!)) {
            listCampaignUseWorkflow.push({
              id: campaign?.id,
              name: campaign?.name,
              createAt: campaign?.createAt,
            });
          }
        });
        listCampaignUseWorkflow = _.sortBy(listCampaignUseWorkflow, "createAt");

        workflow.listCampaign = listCampaignUseWorkflow;
        workflow.lastRun = mapLastRun.get(workflow.id!);
      });

      res = {
        data: listWorkflow,
        totalData: res?.totalData || 0,
        totalPage: res?.totalPage || 0,
        page: res?.page || 0,
        pageSize: res?.pageSize || 0,
      };

      event.reply(MESSAGE.GET_LIST_WORKFLOW_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcIdPayload>(
    MESSAGE.GET_ONE_WORKFLOW,
    MESSAGE.GET_ONE_WORKFLOW_RES,
    async (event, payload) => {
      const { id } = payload;
      const [res] = await workflowDB.getOneWorkflow(id);

      event.reply(MESSAGE.GET_ONE_WORKFLOW_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcCreateWorkflowPayload>(
    MESSAGE.CREATE_WORKFLOW,
    MESSAGE.CREATE_WORKFLOW_RES,
    async (event, payload) => {
      const { requestId } = payload;
      const [res, err] = await workflowDB.createWorkflow(payload?.data);
      if (err) {
        event.reply(MESSAGE.CREATE_WORKFLOW_RES, {
          error: err?.message,
          requestId,
        });
        return;
      }
      event.reply(MESSAGE.CREATE_WORKFLOW_RES, {
        data: res,
        requestId,
      });
    },
  );

  onIpc<IpcUpdateWorkflowPayload>(
    MESSAGE.UPDATE_WORKFLOW,
    MESSAGE.UPDATE_WORKFLOW_RES,
    async (event, payload) => {
      const { requestId, data } = payload;
      const [updatedWorkflow, err] = await workflowDB.updateWorkflow(data);
      if (err || !updatedWorkflow) {
        event.reply(MESSAGE.UPDATE_WORKFLOW_RES, {
          error: err?.message || "Failed to update workflow",
          requestId,
        });
        return;
      }

      const [listCampaign] = await campaignDB.getListCampaignByWorkflowId([
        updatedWorkflow?.id!,
      ]);
      let listCampaignUseWorkflow: ICampaign[] = [];
      listCampaign?.forEach((campaign: ICampaign) => {
        if (campaign?.listWorkflowId?.includes(updatedWorkflow?.id!)) {
          listCampaignUseWorkflow.push({
            id: campaign?.id,
            name: campaign?.name,
            createAt: campaign?.createAt,
          });
        }
      });
      listCampaignUseWorkflow = _.sortBy(listCampaignUseWorkflow, "createAt");
      updatedWorkflow.listCampaign = listCampaignUseWorkflow;
      const mapLastRun = await pipelineExecutionDB.getLatestWorkflowRun([
        updatedWorkflow.id!,
      ]);
      updatedWorkflow.lastRun = mapLastRun.get(updatedWorkflow.id!);

      event.reply(MESSAGE.UPDATE_WORKFLOW_RES, {
        data: updatedWorkflow,
        requestId,
      });
    },
  );

  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_WORKFLOW,
    MESSAGE.DELETE_WORKFLOW_RES,
    async (event, payload) => {
      const listWorkflowId = payload?.data || [];
      await pipelineStepDB.deleteStep({
        workflowId: { [Op.in]: listWorkflowId },
      });
      await pipelineExecutionDB.deleteBy({
        listDirectWorkflowId: listWorkflowId,
      });

      workflowOutputStore.deleteByWorkflow(listWorkflowId);
      const [res, err] = await workflowDB.deleteWorkflow(listWorkflowId);
      event.reply(MESSAGE.DELETE_WORKFLOW_RES, {
        data: res,
        error: err?.message,
      });
    },
  );

  onIpc<IpcExportWorkflowPayload>(
    MESSAGE.EXPORT_WORKFLOW,
    MESSAGE.EXPORT_WORKFLOW_RES,
    async (event, payload) => {
      const listWorkflowId = payload?.listWorkflowId || [];
      const { folderPath, fileName } = payload;

      const err = await exportWorkflow({
        listWorkflowId,
        folderPath,
        fileName,
      });
      event.reply(MESSAGE.EXPORT_WORKFLOW_RES, {
        error: err?.message,
      });
    },
  );

  onIpc<IpcImportWorkflowPayload>(
    MESSAGE.IMPORT_WORKFLOW,
    MESSAGE.IMPORT_WORKFLOW_RES,
    async (event, payload) => {
      const { listFilePath } = payload;

      const err = await importWorkflow(listFilePath);
      event.reply(MESSAGE.IMPORT_WORKFLOW_RES, {
        error: err?.message,
      });
    },
  );
};
