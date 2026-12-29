import _ from "lodash";
import dayjs from "dayjs";
import { profileGroupDB } from "@/electron/database/profileGroup";
import { profileDB } from "@/electron/database/profile";
import { MESSAGE } from "@/electron/constant";
import { getUsedByCampaignError, onIpc } from "./helpers";
import type {
  IpcCreateProfileGroupPayload,
  IpcDeletePayload,
  IpcGetListProfileGroupPayload,
  IpcIdPayload,
  IpcUpdateProfileGroupPayload,
} from "@/electron/ipcTypes";
import { ICampaign, IProfileGroup } from "../type";
import { campaignDB } from "../database/campaign";
import { pipelineExecutionDB } from "../database/pipelineExecution";

const ACTIVE_PROFILE_DAYS = 7;

export const profileGroupController = () => {
  onIpc(
    MESSAGE.GET_PROFILE_STATS,
    MESSAGE.GET_PROFILE_STATS_RES,
    async (event, _payload) => {
      const [profileCount, countError] = await profileGroupDB.getProfileCount();
      if (!profileCount) {
        event.reply(MESSAGE.GET_PROFILE_STATS_RES, {
          error: countError?.message,
        });
        return;
      }

      const { listGroup } = profileCount;
      const listDayStart = _.range(ACTIVE_PROFILE_DAYS - 1, -1).map((daysAgo) =>
        dayjs().startOf("day").subtract(daysAgo, "day").valueOf(),
      );
      const [listCampaign, campaignError] =
        await campaignDB.getListCampaignByProfileGroupId(
          _.map(listGroup, "id"),
        );
      const [listRun, runError] = await pipelineExecutionDB.getListCampaignRun(
        listDayStart[0],
      );
      const error = campaignError || runError;
      if (error) {
        event.reply(MESSAGE.GET_PROFILE_STATS_RES, { error: error.message });
        return;
      }

      // 2 campaigns can use the same group: its profiles are counted once
      const countProfile = (listCampaignId: number[]): number => {
        const listGroupId = listCampaign
          .filter((campaign) => listCampaignId.includes(campaign.id!))
          .map((campaign) => campaign.profileGroupId);
        return _.sumBy(
          listGroup.filter((group) => listGroupId.includes(group.id)),
          "total",
        );
      };
      const runByDay = _.groupBy(listRun, (run) =>
        _.findLast(listDayStart, (date) => run.startedAt >= date),
      );

      event.reply(MESSAGE.GET_PROFILE_STATS_RES, {
        data: {
          ...profileCount,
          inCampaign: countProfile(
            listCampaign.map((campaign) => campaign.id!),
          ),
          activeProfile: countProfile(_.map(listRun, "campaignId")),
          listDay: listDayStart.map((date) => ({
            date,
            total: countProfile(_.map(runByDay[date], "campaignId")),
          })),
        },
      });
    },
  );

  onIpc<IpcGetListProfileGroupPayload>(
    MESSAGE.GET_LIST_PROFILE_GROUP,
    MESSAGE.GET_LIST_PROFILE_GROUP_RES,
    async (event, payload) => {
      const { page, pageSize, searchText, sortField } = payload;
      let [res] = await profileGroupDB.getListProfileGroup(
        page,
        pageSize,
        searchText,
        sortField,
      );

      const listProfileGroup = res?.data || [];
      const listProfileGroupId =
        listProfileGroup?.map(
          (profileGroup: IProfileGroup) => profileGroup?.id!,
        ) || [];
      const [listCampaign] =
        await campaignDB.getListCampaignByProfileGroupId(listProfileGroupId);
      listProfileGroup?.forEach((profileGroup: IProfileGroup) => {
        let listCampaignUseProfileGroup: ICampaign[] = [];

        listCampaign?.forEach((campaign: ICampaign) => {
          if (campaign?.profileGroupId === profileGroup?.id) {
            listCampaignUseProfileGroup.push(campaign);
          }
        });
        listCampaignUseProfileGroup = _.sortBy(
          listCampaignUseProfileGroup,
          "createAt",
        );

        profileGroup.listCampaign = listCampaignUseProfileGroup;
      });

      res = {
        data: listProfileGroup,
        totalData: res?.totalData || 0,
        totalPage: res?.totalPage || 0,
        page: res?.page || 0,
        pageSize: res?.pageSize || 0,
      };

      event.reply(MESSAGE.GET_LIST_PROFILE_GROUP_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcIdPayload>(
    MESSAGE.GET_ONE_PROFILE_GROUP,
    MESSAGE.GET_ONE_PROFILE_GROUP_RES,
    async (event, payload) => {
      const { id } = payload;
      const [res] = await profileGroupDB.getOneProfileGroup(id);

      event.reply(MESSAGE.GET_ONE_PROFILE_GROUP_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcCreateProfileGroupPayload>(
    MESSAGE.CREATE_PROFILE_GROUP,
    MESSAGE.CREATE_PROFILE_GROUP_RES,
    async (event, payload) => {
      const [res, err] = await profileGroupDB.createProfileGroup(payload?.data);
      if (err) {
        event.reply(MESSAGE.CREATE_PROFILE_GROUP_RES, { error: err?.message });
        return;
      }
      event.reply(MESSAGE.CREATE_PROFILE_GROUP_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcUpdateProfileGroupPayload>(
    MESSAGE.UPDATE_PROFILE_GROUP,
    MESSAGE.UPDATE_PROFILE_GROUP_RES,
    async (event, payload) => {
      const [res, err] = await profileGroupDB.updateProfileGroup(payload?.data);
      if (err) {
        event.reply(MESSAGE.UPDATE_PROFILE_GROUP_RES, { error: err?.message });
        return;
      }
      event.reply(MESSAGE.UPDATE_PROFILE_GROUP_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_PROFILE_GROUP,
    MESSAGE.DELETE_PROFILE_GROUP_RES,
    async (event, payload) => {
      const listGroupId: number[] = payload?.data;

      // the database also deletes the campaigns of a deleted profile group,
      // so a group that a campaign uses is never deleted
      const listCampaign =
        await profileGroupDB.getListCampaignInGroup(listGroupId);
      if (listCampaign.length > 0) {
        event.reply(MESSAGE.DELETE_PROFILE_GROUP_RES, {
          error: getUsedByCampaignError("Profile group", listCampaign),
        });
        return;
      }

      let [res, err] = await profileDB.deleteProfileInGroup(listGroupId);
      if (err) {
        event.reply(MESSAGE.DELETE_PROFILE_GROUP_RES, {
          error: err?.message,
        });
        return;
      }

      [res, err] = await profileGroupDB.deleteProfileGroup(listGroupId);
      if (err) {
        event.reply(MESSAGE.DELETE_PROFILE_GROUP_RES, {
          error: err?.message,
        });
        return;
      }

      event.reply(MESSAGE.DELETE_PROFILE_GROUP_RES, {
        data: res,
      });
    },
  );
};
