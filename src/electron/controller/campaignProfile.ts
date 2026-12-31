import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { MESSAGE, RESPONSE_CODE, NUMBER_OF_COLUMN } from "@/electron/constant";
import { unlockCampaignProfile } from "@/electron/service/campaignProfile";
import {
  deleteProfileFoldersByIds,
  deleteProfileRecordsByIds,
} from "@/electron/service/campaignProfileCleanup";
import { ICampaignProfile, ICampaignProfileColumn } from "@/electron/type";
import { runManager } from "@/electron/simulator/workflow/runManager";
import { getOpenedProfiles } from "@/electron/simulator/openedProfiles";
import { workflowDB } from "@/electron/database/workflow";
import { campaignDB } from "@/electron/database/campaign";
import { onIpc } from "./helpers";
import type {
  IpcCloseCampaignProfilePayload,
  IpcDeletePayload,
  IpcGetCampaignProfileCalculatedValuePayload,
  IpcGetCampaignProfileColumnStatsPayload,
  IpcGetCampaignProfileStatusPayload,
  IpcGetListCampaignProfilePayload,
  IpcOpenCampaignProfilePayload,
  IpcUpdateCampaignProfilePayload,
  IpcUpdateListCampaignProfilePayload,
} from "@/electron/ipcTypes";

export const campaignProfileController = () => {
  onIpc<IpcGetListCampaignProfilePayload>(
    MESSAGE.GET_LIST_CAMPAIGN_PROFILE,
    MESSAGE.GET_LIST_CAMPAIGN_PROFILE_RES,
    async (event, payload) => {
      const {
        page,
        pageSize,
        searchText,
        campaignId,
        isRunning,
        isActive,
        encryptKey,
        sortField,
      } = payload;
      const [res] = await campaignProfileDB.getListCampaignProfile({
        page,
        pageSize,
        searchText,
        campaignId,
        isRunning,
        isActive,
        encryptKey,
        sortField,
      });

      const listData = res?.data?.map((profile: ICampaignProfile) =>
        unlockCampaignProfile(profile, encryptKey),
      );

      event.reply(MESSAGE.GET_LIST_CAMPAIGN_PROFILE_RES, {
        data: { ...res, data: listData },
      });
    },
  );

  onIpc<IpcUpdateCampaignProfilePayload>(
    MESSAGE.UPDATE_CAMPAIGN_PROFILE,
    MESSAGE.UPDATE_CAMPAIGN_PROFILE_RES,
    async (event, payload) => {
      const { requestId, data, encryptKey } = payload;
      const [res, err] = await campaignProfileDB.updateCampaignProfile(data);
      if (err || !res) {
        event.reply(MESSAGE.UPDATE_CAMPAIGN_PROFILE_RES, {
          error: err?.message || "Failed to update profile",
          requestId,
        });
        return;
      }

      event.reply(MESSAGE.UPDATE_CAMPAIGN_PROFILE_RES, {
        data: unlockCampaignProfile(res, encryptKey),
        requestId,
      });
    },
  );

  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_CAMPAIGN_PROFILE,
    MESSAGE.DELETE_CAMPAIGN_PROFILE_RES,
    async (event, payload) => {
      const listId: number[] = payload?.data || [];
      const totalProfile = listId.length;

      await deleteProfileFoldersByIds(listId, totalProfile, (percent) => {
        event.reply(MESSAGE.DELETE_PROFILE_FOLDER_PROGRESS_RES, {
          data: percent,
        });
      });

      await deleteProfileRecordsByIds(listId, totalProfile, (percent) => {
        event.reply(MESSAGE.DELETE_CAMPAIGN_PROFILE_PROGRESS_RES, {
          data: percent,
        });
      });

      event.reply(MESSAGE.DELETE_CAMPAIGN_PROFILE_RES, {
        data: true,
      });
    },
  );

  onIpc<IpcUpdateListCampaignProfilePayload>(
    MESSAGE.UPDATE_LIST_CAMPAIGN_PROFILE,
    MESSAGE.UPDATE_LIST_CAMPAIGN_PROFILE_RES,
    async (event, payload) => {
      const { listID, profile, resetAll, campaignId } = payload;
      const err = await campaignProfileDB.updateListCampaignProfile(
        resetAll,
        listID,
        profile,
        campaignId,
      );
      if (err) {
        event.reply(MESSAGE.UPDATE_LIST_CAMPAIGN_PROFILE_RES, {
          error: err?.message || "Failed to update profiles",
          code: RESPONSE_CODE.ERROR,
        });
        return;
      }

      event.reply(MESSAGE.UPDATE_LIST_CAMPAIGN_PROFILE_RES, {
        data: true,
        code: RESPONSE_CODE.SUCCESS,
      });
    },
  );

  onIpc<IpcOpenCampaignProfilePayload>(
    MESSAGE.OPEN_CAMPAIGN_PROFILE_IN_BROWSER,
    MESSAGE.OPEN_CAMPAIGN_PROFILE_IN_BROWSER_RES,
    async (event, payload) => {
      const { flowProfile } = payload;
      const err = await getOpenedProfiles().open(flowProfile);
      if (err) {
        event.reply(MESSAGE.OPEN_CAMPAIGN_PROFILE_IN_BROWSER_RES, {
          code: RESPONSE_CODE.ERROR,
          error: err?.message,
        });
        return;
      }

      event.reply(MESSAGE.OPEN_CAMPAIGN_PROFILE_IN_BROWSER_RES, {
        code: RESPONSE_CODE.SUCCESS,
      });
    },
  );

  onIpc<IpcCloseCampaignProfilePayload>(
    MESSAGE.CLOSE_CAMPAIGN_PROFILE_IN_BROWSER,
    MESSAGE.CLOSE_CAMPAIGN_PROFILE_IN_BROWSER_RES,
    async (event, payload) => {
      const { campaignId, flowProfile } = payload;
      if (flowProfile) {
        await getOpenedProfiles().close(flowProfile);
      } else {
        await getOpenedProfiles().closeAll(campaignId);
      }
      event.reply(MESSAGE.CLOSE_CAMPAIGN_PROFILE_IN_BROWSER_RES, {
        code: RESPONSE_CODE.SUCCESS,
      });
    },
  );

  onIpc<IpcGetCampaignProfileStatusPayload>(
    MESSAGE.GET_CAMPAIGN_PROFILE_STATUS,
    MESSAGE.GET_CAMPAIGN_PROFILE_STATUS_RES,
    async (event, payload) => {
      const { campaignId, workflowId } = payload;

      let totalProfile = 0;
      let totalUnFinishedProfile = 0;
      const run = runManager.findLatest(workflowId, campaignId);
      const currentRound = run?.monitor.currentRound || 0;

      if (campaignId) {
        [totalProfile, totalUnFinishedProfile] =
          await campaignProfileDB.getCampaignProfileStatus(campaignId);
      } else if (run) {
        const [workflowRecord] = await workflowDB.getOneWorkflow(workflowId!);
        [totalProfile, totalUnFinishedProfile] =
          run.profilePicker.getTestProfileStatus(
            workflowRecord?.numberOfRound || 0,
          );
      }

      event.reply(MESSAGE.GET_CAMPAIGN_PROFILE_STATUS_RES, {
        totalProfile,
        totalUnFinishedProfile,
        currentRound,
      });
    },
  );

  onIpc<IpcGetCampaignProfileCalculatedValuePayload>(
    MESSAGE.GET_CAMPAIGN_PROFILE_CALCULATED_VALUE,
    MESSAGE.GET_CAMPAIGN_PROFILE_CALCULATED_VALUE_RES,
    async (event, payload) => {
      const {
        campaignId,
        listColumn = [],
        useProvidedColumn = false,
      } = payload;
      const [calculatedValue, err] = await campaignProfileDB.getCalculatedValue(
        campaignId,
        listColumn,
        useProvidedColumn,
      );

      if (err) {
        event.reply(MESSAGE.GET_CAMPAIGN_PROFILE_CALCULATED_VALUE_RES, {
          code: RESPONSE_CODE.ERROR,
        });
        return;
      }

      event.reply(MESSAGE.GET_CAMPAIGN_PROFILE_CALCULATED_VALUE_RES, {
        data: calculatedValue,
      });
    },
  );

  onIpc<IpcGetCampaignProfileColumnStatsPayload>(
    MESSAGE.GET_CAMPAIGN_PROFILE_COLUMN_STATS,
    MESSAGE.GET_CAMPAIGN_PROFILE_COLUMN_STATS_RES,
    async (event, payload) => {
      const { campaignId } = payload;
      const [campaign, err] = await campaignDB.getOneCampaign(campaignId);
      if (err) {
        event.reply(MESSAGE.GET_CAMPAIGN_PROFILE_COLUMN_STATS_RES, {
          code: RESPONSE_CODE.ERROR,
          message: err?.message,
        });
        return;
      }

      const listColumn: ICampaignProfileColumn[] = Array.from(
        { length: NUMBER_OF_COLUMN },
        (_, i) => {
          const num = i + 1;
          return {
            variable: (campaign as any)?.[`col${num}Variable`],
            label: (campaign as any)?.[`col${num}Label`],
            fieldName: `col${num}Value`,
          };
        },
      ).filter((column) => column?.variable && column?.label);

      const results: ICampaignProfileColumn[] = [];
      for (const column of listColumn) {
        const [calculatedValue, err] =
          await campaignProfileDB.getCalculatedValue(
            campaignId,
            [column.fieldName],
            true,
          );
        if (err || calculatedValue === "0" || !calculatedValue) {
          continue;
        }

        results.push({
          ...column,
          value: calculatedValue,
        });
      }

      event.reply(MESSAGE.GET_CAMPAIGN_PROFILE_COLUMN_STATS_RES, {
        data: results,
      });
    },
  );
};
