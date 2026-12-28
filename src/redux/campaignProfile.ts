import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { ICampaignProfile, ICampaignProfileColumn } from "@/electron/type";
import { getNewPageSize, updateOrDelete, DEFAULT_PAGE_SIZE } from "./util";

export interface IStatus {
  totalProfile: number;
  totalUnFinishedProfile: number;
}
interface ICampaignProfileState {
  listCampaignProfile: ICampaignProfile[];
  page: number;
  pageSize: number;
  totalData: number;
  selectedCampaignProfile: ICampaignProfile | null;
  status: IStatus;
  calculatedValue: string;
  mapOpenProfileId: { [key: number]: boolean };
  listColumnStats: ICampaignProfileColumn[];
}

const initialState: ICampaignProfileState = {
  listCampaignProfile: [],
  totalData: 0,
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  selectedCampaignProfile: null,
  status: { totalProfile: 0, totalUnFinishedProfile: 0 },
  calculatedValue: "",
  mapOpenProfileId: {},
  listColumnStats: [],
};

export const campaignProfileSlice = createSlice({
  name: "CampaignProfile",
  initialState,
  reducers: {
    actSaveGetListCampaignProfile: (
      state: ICampaignProfileState,
      action: PayloadAction<any>,
    ) => {
      const { payload } = action;
      state.listCampaignProfile = payload?.data;
      state.page = payload?.page;
      state.pageSize = getNewPageSize(state.pageSize, payload?.pageSize);
      state.totalData = payload?.totalData;
    },
    actSaveSelectedCampaignProfile: (
      state: ICampaignProfileState,
      action: PayloadAction<ICampaignProfile | null>,
    ) => {
      state.selectedCampaignProfile = action.payload;
    },
    actSaveUpdateCampaignProfile: (
      state: ICampaignProfileState,
      action: PayloadAction<ICampaignProfile>,
    ) => {
      const { payload } = action;

      state.listCampaignProfile = updateOrDelete(
        payload?.id!,
        state?.listCampaignProfile,
        payload,
      );
    },
    actSaveCampaignProfileStatus: (
      state: ICampaignProfileState,
      action: PayloadAction<IStatus>,
    ) => {
      const { payload } = action;
      state.status = {
        totalProfile: payload?.totalProfile,
        totalUnFinishedProfile: payload?.totalUnFinishedProfile,
      };
    },
    actSaveCalculatedValue: (
      state: ICampaignProfileState,
      action: PayloadAction<string>,
    ) => {
      state.calculatedValue = action.payload;
    },
    actSetMapOpenProfileId: (
      state: ICampaignProfileState,
      action: PayloadAction<{ [key: number]: boolean }>,
    ) => {
      state.mapOpenProfileId = action.payload || {};
    },
    actSetListColumnStats: (
      state: ICampaignProfileState,
      action: PayloadAction<ICampaignProfileColumn[]>,
    ) => {
      state.listColumnStats = action.payload;
    },
    actSetPageSize: (
      state: ICampaignProfileState,
      action: PayloadAction<number>,
    ) => {
      state.pageSize = getNewPageSize(state.pageSize, action.payload);
    },
  },
});

export const {
  actSaveGetListCampaignProfile,
  actSaveSelectedCampaignProfile,
  actSaveUpdateCampaignProfile,
  actSaveCampaignProfileStatus,
  actSaveCalculatedValue,
  actSetMapOpenProfileId,
  actSetListColumnStats,
  actSetPageSize,
} = campaignProfileSlice.actions;
export default campaignProfileSlice.reducer;
