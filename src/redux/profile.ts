import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { IProfile } from "@/electron/type";
import { getNewPageSize, updateOrDelete, DEFAULT_PAGE_SIZE } from "./util";

interface IProfileState {
  listProfile: IProfile[];
  page: number;
  pageSize: number;
  totalData: number;
  selectedProfile: IProfile | null;
  tableViewMode: string;
}

const initialState: IProfileState = {
  listProfile: [],
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  totalData: 0,
  selectedProfile: null,
  tableViewMode: "",
};

export const profileSlice = createSlice({
  name: "Profile",
  initialState,
  reducers: {
    actSaveGetListProfile: (
      state: IProfileState,
      action: PayloadAction<any>,
    ) => {
      const { payload } = action;
      state.listProfile = payload?.data;
      state.page = payload?.page;
      state.pageSize = getNewPageSize(state.pageSize, payload?.pageSize);
      state.totalData = payload?.totalData;
    },
    actSaveSelectedProfile: (
      state: IProfileState,
      action: PayloadAction<IProfile | null>,
    ) => {
      state.selectedProfile = action.payload;
    },
    actSaveUpdateProfile: (
      state: IProfileState,
      action: PayloadAction<IProfile>,
    ) => {
      const { payload } = action;

      state.listProfile = updateOrDelete(
        payload?.id!,
        state?.listProfile,
        payload,
      );
    },
    actSetTableViewMode: (
      state: IProfileState,
      action: PayloadAction<string>,
    ) => {
      const { payload } = action;
      state.tableViewMode = payload;
    },
    actSetPageSize: (state: IProfileState, action: PayloadAction<number>) => {
      state.pageSize = getNewPageSize(state.pageSize, action.payload);
    },
  },
});

export const {
  actSaveGetListProfile,
  actSaveSelectedProfile,
  actSaveUpdateProfile,
  actSetTableViewMode,
  actSetPageSize,
} = profileSlice.actions;
export default profileSlice.reducer;
