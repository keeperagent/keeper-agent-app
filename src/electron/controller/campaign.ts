import _ from "lodash";
import { Op } from "sequelize";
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
  AppLogType,
  ICampaign,
  ICampaignProfile,
  IPipeline,
  IProfile,
  IStaticProxy,
  IWorkflow,
} from "@/electron/type";
import { appLogDB } from "@/electron/database/appLog";
import { AppLogModel } from "@/electron/database";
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

export const campaignController = () => {
  onIpc<IpcGetListCampaignPayload>(
    MESSAGE.GET_LIST_CAMPAIGN,
    MESSAGE.GET_LIST_CAMPAIGN_RES,
    async (event, payload) => {
      const { page, pageSize, searchText, sortField } = payload;
      const [res] = await campaignDB.getListCampaign(
        page,
        pageSize,
        searchText,
        sortField,
      );

      let listCampaign = res?.data || [];
      const listCampaignId = listCampaign.map(
        (campaign: ICampaign) => campaign?.id!,
      );
      const listWorkflowId = _.uniq(
        listCampaign.flatMap(
          (campaign: ICampaign) => campaign?.listWorkflowId || [],
        ),
      );
      const latestLogByCampaignWorkflow =
        await appLogDB.getLatestWorkflowLogsByCampaign(
          listCampaignId,
          listWorkflowId,
        );

      const listPipelineId = _.uniq(
        listCampaign.flatMap(
          (campaign: ICampaign) => campaign?.listPipelineId || [],
        ),
      );
      const latestPipelineLogByCampaign =
        await appLogDB.getLatestPipelineLogsByCampaign(
          listCampaignId,
          listPipelineId,
        );

      listCampaign = listCampaign?.map((campaign) => {
        campaign.listPipeline = (campaign?.listPipeline || []).map(
          (pipeline: IPipeline) => {
            const latestLog = latestPipelineLogByCampaign.get(
              `${campaign?.id}:${pipeline?.id}`,
            );
            return {
              ...pipeline,
              lastRunTime: latestLog?.startedAt || 0,
              lastEndTime: latestLog?.finishedAt || 0,
            };
          },
        );
        const listWorkflowWithTime: IWorkflow[] = [];
        campaign?.listWorkflow?.forEach((workflow: IWorkflow) => {
          const latestLog = latestLogByCampaignWorkflow.get(
            `${campaign?.id}:${workflow?.id}`,
          );
          if (latestLog) {
            workflow.lastRunTime = latestLog.startedAt || 0;
            workflow.lastEndTime = latestLog.finishedAt || 0;
          }
          listWorkflowWithTime.push(workflow);
        });

        campaign.listWorkflow = listWorkflowWithTime;
        return campaign;
      });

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
          error: err?.message,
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
      const err = await exportCampaignProfile({
        campaignId,
        folderPath,
        fileName,
        encryptKey,
      });

      event.reply(MESSAGE.EXPORT_CAMPAIGN_PROFILE_RES, {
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

      event.reply(MESSAGE.UPDATE_CAMPAIGN_RES, {
        data: res,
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
      await AppLogModel.destroy({
        where: {
          campaignId: { [Op.in]: listCampaignID },
          logType: AppLogType.SCHEDULE,
        },
      });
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
