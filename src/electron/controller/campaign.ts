import _ from "lodash";
import dayjs from "dayjs";
import { uid } from "uid/secure";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { campaignDB } from "@/electron/database/campaign";
import { workflowOutputStore } from "@/electron/simulator/workflow/output";
import { profileDB } from "@/electron/database/profile";
import { staticProxyDB } from "@/electron/database/staticProxy";
import { sleep } from "@/electron/service/util";
import {
  exportCampaignConfig,
  importCampaignConfig,
} from "@/electron/service/campaign";
import { exportCampaignProfile } from "@/electron/service/campaignProfile";
import {
  deleteProfileFoldersByIds,
  deleteProfileRecordsByIds,
} from "@/electron/service/campaignProfileCleanup";
import { MESSAGE, PROFILE_TYPE } from "@/electron/constant";
import {
  ICampaign,
  ICampaignProfile,
  IPipeline,
  IProfile,
  IStaticProxy,
  IWorkflow,
} from "@/electron/type";
import { pipelineExecutionDB } from "@/electron/database/pipelineExecution";
import {
  SORT_BY_LAST_RUN,
  findCampaignIdsByRun,
  loadLastRuns,
} from "@/electron/service/lastRun";
import { onIpc } from "./helpers";
import type {
  IpcCreateCampaignPayload,
  IpcDeletePayload,
  IpcExportCampaignPayload,
  IpcExportCampaignProfilePayload,
  IpcGetListCampaignPayload,
  IpcIdPayload,
  IpcImportCampaignPayload,
  IpcUpdateCampaignPayload,
} from "@/electron/ipcTypes";

const ACTIVE_CAMPAIGN_DAYS = 7;

// the last run of each campaign, and of each workflow and pipeline in it
const addLastRuns = async (listCampaign: ICampaign[]): Promise<ICampaign[]> => {
  const lastRuns = await loadLastRuns(listCampaign);
  return listCampaign.map((campaign) => ({
    ...campaign,
    listPipeline: campaign?.listPipeline?.map((pipeline: IPipeline) => ({
      ...pipeline,
      lastRun: lastRuns.ofPipeline(campaign.id!, pipeline.id!),
    })),
    listWorkflow: campaign?.listWorkflow?.map((workflow: IWorkflow) => ({
      ...workflow,
      lastRun: lastRuns.ofWorkflow(campaign.id!, workflow.id!),
    })),
    lastRun: lastRuns.ofCampaign(campaign),
  }));
};

export const campaignController = () => {
  onIpc(
    MESSAGE.GET_CAMPAIGN_STATS,
    MESSAGE.GET_CAMPAIGN_STATS_RES,
    async (event, _payload) => {
      const [listCampaign, campaignError] =
        await campaignDB.getListCampaignSummary();
      const listDayStart = _.range(ACTIVE_CAMPAIGN_DAYS - 1, -1).map(
        (daysAgo) => dayjs().startOf("day").subtract(daysAgo, "day").valueOf(),
      );
      const [listRun, runError] = await pipelineExecutionDB.getListCampaignRun(
        listDayStart[0],
      );
      const error = campaignError || runError;
      if (error) {
        event.reply(MESSAGE.GET_CAMPAIGN_STATS_RES, { error: error.message });
        return;
      }

      // deleted campaigns can still have runs in the history
      const listCampaignId = listCampaign.map((campaign) => campaign.id);
      const listValidRun = listRun.filter((run) =>
        listCampaignId.includes(run.campaignId),
      );
      const runByDay = _.groupBy(listValidRun, (run) =>
        _.findLast(listDayStart, (date) => run.startedAt >= date),
      );
      const listDay = listDayStart.map((date) => ({
        date,
        total: _.uniqBy(runByDay[date], "campaignId").length,
      }));
      const activeCampaign = _.uniqBy(listValidRun, "campaignId").length;
      event.reply(MESSAGE.GET_CAMPAIGN_STATS_RES, {
        data: { listCampaign, listDay, activeCampaign },
      });
    },
  );

  onIpc<IpcGetListCampaignPayload>(
    MESSAGE.GET_LIST_CAMPAIGN,
    MESSAGE.GET_LIST_CAMPAIGN_RES,
    async (event, payload) => {
      const { page, pageSize, searchText, sortField, status } = payload;
      const isSortByLastRun = sortField?.field === SORT_BY_LAST_RUN;
      const listMatchId =
        status || isSortByLastRun
          ? await findCampaignIdsByRun(status, sortField)
          : undefined;
      const [res] = await campaignDB.getListCampaign(
        page,
        pageSize,
        searchText,
        sortField,
        listMatchId,
        isSortByLastRun,
      );

      const listCampaign = await addLastRuns(res?.data || []);
      event.reply(MESSAGE.GET_LIST_CAMPAIGN_RES, {
        data: { ...res, data: listCampaign },
      });
    },
  );

  onIpc<IpcIdPayload>(
    MESSAGE.GET_ONE_CAMPAIGN,
    MESSAGE.GET_ONE_CAMPAIGN_RES,
    async (event, payload) => {
      const { id } = payload;
      const [res] = await campaignDB.getOneCampaign(id);

      event.reply(MESSAGE.GET_ONE_CAMPAIGN_RES, {
        data: res,
      });
    },
  );

  onIpc<{ campaignId: number }>(
    MESSAGE.SYNC_CAMPAIGN_PROFILE,
    MESSAGE.SYNC_CAMPAIGN_PROFILE_RES,
    async (event, payload) => {
      const { campaignId } = payload;
      const [campaign, err] = await campaignDB.getOneCampaign(campaignId);
      if (err || !campaign) {
        event.reply(MESSAGE.SYNC_CAMPAIGN_PROFILE_RES, {
          error: err?.message || "Campaign not found",
        });
        return;
      }
      const { isUseProxy, proxyGroupId, profileGroupId } = campaign || {};

      let listStaticProxy: IStaticProxy[] = [];
      if (isUseProxy && proxyGroupId) {
        [listStaticProxy] =
          await staticProxyDB.getListStaticProxyInGroup(proxyGroupId);
      }

      await initCampaignProfile(profileGroupId!, listStaticProxy, campaignId);
      event.reply(MESSAGE.SYNC_CAMPAIGN_PROFILE_RES, {});
    },
  );

  onIpc<IpcExportCampaignProfilePayload>(
    MESSAGE.EXPORT_CAMPAIGN_PROFILE,
    MESSAGE.EXPORT_CAMPAIGN_PROFILE_RES,
    async (event, payload) => {
      const { campaignId, folderPath, fileName, encryptKey } = payload;
      const [lockedCount, err] = await exportCampaignProfile({
        campaignId,
        folderPath,
        fileName,
        encryptKey,
      });

      event.reply(MESSAGE.EXPORT_CAMPAIGN_PROFILE_RES, {
        data: { lockedCount },
        error: err?.message,
      });
    },
  );

  onIpc<IpcCreateCampaignPayload>(
    MESSAGE.CREATE_CAMPAIGN,
    MESSAGE.CREATE_CAMPAIGN_RES,
    async (event, payload) => {
      const campaign = payload?.data as ICampaign;
      let [res, err] = await campaignDB.createCampaign(campaign);
      if (err || !res) {
        event.reply(MESSAGE.CREATE_CAMPAIGN_RES, {
          error: err?.message || "Failed to create campaign",
        });
        return;
      }
      const { proxyGroupId, isUseProxy, profileGroupId } = campaign;

      let listStaticProxy: IStaticProxy[] = [];
      if (isUseProxy && proxyGroupId) {
        [listStaticProxy] =
          await staticProxyDB.getListStaticProxyInGroup(proxyGroupId);
      }

      // create CampaignProfile
      await initCampaignProfile(profileGroupId!, listStaticProxy, res?.id!);
      [res] = await campaignDB.getOneCampaign(res?.id!);

      event.reply(MESSAGE.CREATE_CAMPAIGN_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcUpdateCampaignPayload>(
    MESSAGE.UPDATE_CAMPAIGN,
    MESSAGE.UPDATE_CAMPAIGN_RES,
    async (event, payload) => {
      const campaign = payload?.data as ICampaign;
      const [res, err] = await campaignDB.updateCampaign({
        ...campaign,
        listColumnForCalculate: JSON.stringify(
          campaign?.listColumnForCalculate || [],
        ),
        columnOrder: JSON.stringify(campaign?.columnOrder || []) as any,
      });

      if (err) {
        event.reply(MESSAGE.UPDATE_CAMPAIGN_RES, { error: err?.message });
        return;
      }

      if (campaign.profileType === PROFILE_TYPE.CUSTOM_SELECT) {
        await campaignProfileDB.updateActiveStatus([], false, campaign?.id!);
        await campaignProfileDB.updateActiveStatus(
          campaign?.listCampaignProfileId || [],
          true,
          campaign?.id!,
        );
      }

      // the table replaces the row with this reply, without the last run its column goes blank
      const [updatedCampaign] = await addLastRuns(res ? [res] : []);
      event.reply(MESSAGE.UPDATE_CAMPAIGN_RES, {
        data: updatedCampaign,
      });
    },
  );

  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_CAMPAIGN,
    MESSAGE.DELETE_CAMPAIGN_RES,
    async (event, payload) => {
      const listCampaignID = payload?.data;
      workflowOutputStore.deleteByCampaign(listCampaignID);

      // count total profile need to delete
      const [listCount] = await campaignProfileDB.countTotalCampaignProfile(
        listCampaignID,
        false,
      );
      let totalProfile = 0;
      listCount?.forEach((countByCampaign) => {
        totalProfile += countByCampaign?.count || 0;
      });

      // collect all profile IDs across campaigns
      const allProfileIds: number[] = [];
      for (const campaignId of listCampaignID) {
        const [listProfileId] =
          await campaignProfileDB.getListCampaignProfileIdByCampaign(
            campaignId,
          );
        if (listProfileId) {
          allProfileIds.push(...listProfileId);
        }
      }

      await deleteProfileFoldersByIds(
        allProfileIds,
        totalProfile,
        (percent) => {
          event.reply(MESSAGE.DELETE_PROFILE_FOLDER_PROGRESS_RES, {
            data: percent,
          });
        },
      );

      await deleteProfileRecordsByIds(
        allProfileIds,
        totalProfile,
        (percent) => {
          event.reply(MESSAGE.DELETE_CAMPAIGN_PROFILE_PROGRESS_RES, {
            data: percent,
          });
        },
      );

      await sleep(2000);
      await pipelineExecutionDB.deleteBy({ listCampaignId: listCampaignID });
      event.reply(MESSAGE.DELETE_STEP_RELATED_TO_CAMPAIGN_RES, {
        data: true,
      });

      await sleep(2000);
      const [res, err] = await campaignDB.deleteCampaign(listCampaignID);
      if (err) {
        event.reply(MESSAGE.DELETE_CAMPAIGN_RES, {
          error: err?.message,
        });
        return;
      }

      event.reply(MESSAGE.DELETE_CAMPAIGN_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcExportCampaignPayload>(
    MESSAGE.EXPORT_CAMPAIGN,
    MESSAGE.EXPORT_CAMPAIGN_RES,
    async (event, payload) => {
      const { campaignId, folderPath, fileName } = payload;

      const err = await exportCampaignConfig(campaignId, folderPath, fileName);
      event.reply(MESSAGE.EXPORT_CAMPAIGN_RES, {
        error: err?.message,
      });
    },
  );

  onIpc<IpcImportCampaignPayload>(
    MESSAGE.IMPORT_CAMPAIGN,
    MESSAGE.IMPORT_CAMPAIGN_RES,
    async (event, payload) => {
      const { campaignId, filePath } = payload;

      const err = await importCampaignConfig(campaignId, filePath);
      event.reply(MESSAGE.IMPORT_CAMPAIGN_RES, {
        error: err?.message,
      });
    },
  );
};

const initCampaignProfile = async (
  profileGroupId: number,
  listStaticProxy: IStaticProxy[],
  campaignId: number,
) => {
  if (!profileGroupId) {
    return;
  }
  const batchSize = 1000;
  const page = 1;
  let currentStaticProxyIndex = 0;
  const [res1] = await profileDB.getListProfile(
    page,
    batchSize,
    undefined,
    profileGroupId,
  );
  let [allCampaignProfile] =
    await campaignProfileDB.getAllProfileOfCampaign(campaignId);
  allCampaignProfile = allCampaignProfile || [];
  const listNewCampaignProfile: any[] = [];

  const { totalPage = 0 } = res1 || {};
  for (let i = page; i <= totalPage; i++) {
    const [res2] = await profileDB.getListProfile(
      i,
      batchSize,
      undefined,
      profileGroupId,
    );

    const { data } = res2 || {};
    const batchCampaignProfile: ICampaignProfile[] = [];
    data
      ?.map((profile: IProfile) =>
        _.omit(profile, [
          "id",
          "createAt",
          "updateAt",
          "wallet",
          "listResource",
          "group",
        ]),
      )

      ?.forEach((profile: IProfile) => {
        const profileFolder = uid(25);
        let campaignProfile: ICampaignProfile = {
          ...profile,
          campaignId,
          round: 0,
          profileFolder,
          isActive: true,
        };

        if (listStaticProxy.length > 0) {
          const proxyId = listStaticProxy[currentStaticProxyIndex]?.id;
          if (proxyId !== undefined) {
            campaignProfile = {
              ...campaignProfile,
              proxyId,
            };
          }

          currentStaticProxyIndex += 1;
          if (currentStaticProxyIndex === listStaticProxy.length) {
            currentStaticProxyIndex = 0; // reset
          }
        }

        // CampaignProfile need to be unique in each Campaign
        const listProfileToCompare = [
          ...allCampaignProfile!,
          ...listNewCampaignProfile,
        ];
        const existedProfiles = listProfileToCompare.filter(
          (profileToCompare: any) => {
            return (
              profileToCompare?.walletId === campaignProfile?.walletId &&
              profileToCompare?.walletGroupId ===
                campaignProfile?.walletGroupId &&
              _.isEqual(
                profileToCompare?.listResourceId,
                campaignProfile?.listResourceId,
              )
            );
          },
        );
        const isExist = existedProfiles?.length > 0;
        if (!isExist) {
          batchCampaignProfile.push(campaignProfile);
          listNewCampaignProfile.push(campaignProfile);
        }
      });

    await campaignProfileDB.createBulkCampaignProfile(batchCampaignProfile);
  }
};
