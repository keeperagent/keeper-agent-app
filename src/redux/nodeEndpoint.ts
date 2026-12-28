import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { INodeEndpoint } from "@/electron/type";
import { getNewPageSize, updateOrDelete, DEFAULT_PAGE_SIZE } from "./util";

interface INodeEndpointState {
  listNodeEndpoint: INodeEndpoint[];
  page: number;
  pageSize: number;
  totalData: number;
  selectedNodeEndpoint: INodeEndpoint | null;
}

const initialState: INodeEndpointState = {
  listNodeEndpoint: [],
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  totalData: 0,
  selectedNodeEndpoint: null,
};

export const nodeEndpointSlice = createSlice({
  name: "NodeEndpoint",
  initialState,
  reducers: {
    actSaveGetListNodeEndpoint: (
      state: INodeEndpointState,
      action: PayloadAction<any>,
    ) => {
      const { payload } = action;
      state.listNodeEndpoint = payload?.data;
      state.page = payload?.page;
      state.pageSize = getNewPageSize(state.pageSize, payload?.pageSize);
      state.totalData = payload?.totalData;
    },
    actSaveSelectedNodeEndpoint: (
      state: INodeEndpointState,
      action: PayloadAction<INodeEndpoint | null>,
    ) => {
      state.selectedNodeEndpoint = action.payload;
    },
    actSaveUpdateNodeEndpoint: (
      state: INodeEndpointState,
      action: PayloadAction<INodeEndpoint>,
    ) => {
      const { payload } = action;

      state.listNodeEndpoint = updateOrDelete(
        payload?.id!,
        state?.listNodeEndpoint,
        payload,
      );
    },
    actSetPageSize: (
      state: INodeEndpointState,
      action: PayloadAction<number>,
    ) => {
      state.pageSize = getNewPageSize(state.pageSize, action.payload);
    },
  },
});

export const {
  actSaveGetListNodeEndpoint,
  actSaveSelectedNodeEndpoint,
  actSaveUpdateNodeEndpoint,
  actSetPageSize,
} = nodeEndpointSlice.actions;
export default nodeEndpointSlice.reducer;
