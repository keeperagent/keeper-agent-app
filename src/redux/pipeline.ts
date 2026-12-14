import { createSlice, PayloadAction, current } from "@reduxjs/toolkit";
import { IPipeline, ISorter } from "@/electron/type";
import { RootState } from "./store";
import { getNewPageSize, updateOrDelete, DEFAULT_PAGE_SIZE } from "./util";

interface IPipelineState {
  listPipeline: IPipeline[];
  selectedPipeline: IPipeline | null;
  isModalOpen: boolean;
  totalData: number;
  pageSize: number;
  tableViewMode: string | null;
  sortField: ISorter | {};
  runningPipelineIds: number[];
}

const initialState: IPipelineState = {
  listPipeline: [],
  selectedPipeline: null,
  isModalOpen: false,
  totalData: 0,
  pageSize: DEFAULT_PAGE_SIZE,
  tableViewMode: null,
  sortField: {},
  runningPipelineIds: [],
};

export const pipelineSlice = createSlice({
  name: "Pipeline",
  initialState,
  reducers: {
    actSaveGetListPipeline: (
      state: IPipelineState,
      action: PayloadAction<any>,
    ) => {
      const { payload } = action;
      state.listPipeline = payload?.data;
      state.totalData = payload?.data?.length;
    },
    actSaveCreatePipeline: (
      state: IPipelineState,
      action: PayloadAction<IPipeline>,
    ) => {
      const { payload } = action;
      let newListData = current(state.listPipeline);
      newListData = [payload, ...newListData];
      state.listPipeline = newListData;
    },
    actSaveUpdatePipeline: (
      state: IPipelineState,
      action: PayloadAction<IPipeline>,
    ) => {
      const { payload } = action;
      state.listPipeline = updateOrDelete(
        payload?.id!,
        state?.listPipeline,
        payload,
      );
    },
    actSaveSelectedPipeline: (
      state: IPipelineState,
      action: PayloadAction<IPipeline | null>,
    ) => {
      const { payload } = action;
      state.selectedPipeline = payload;
    },
    actSetModalOpen: (state: IPipelineState, action: PayloadAction<any>) => {
      const { payload } = action;
      state.isModalOpen = payload;
    },
    actSetTableViewMode: (
      state: IPipelineState,
      action: PayloadAction<string>,
    ) => {
      const { payload } = action;
      state.tableViewMode = payload;
    },
    actSetSortField: (
      state: IPipelineState,
      action: PayloadAction<ISorter>,
    ) => {
      const { payload } = action;
      state.sortField = { ...state.sortField, ...payload };
    },
    actSetPageSize: (state: IPipelineState, action: PayloadAction<number>) => {
      state.pageSize = getNewPageSize(state.pageSize, action.payload);
    },
    actSetRunningPipelineIds: (
      state: IPipelineState,
      action: PayloadAction<number[]>,
    ) => {
      state.runningPipelineIds = action.payload;
    },
  },
});

export const {
  actSaveGetListPipeline,
  actSaveCreatePipeline,
  actSaveUpdatePipeline,
  actSaveSelectedPipeline,
  actSetModalOpen,
  actSetTableViewMode,
  actSetSortField,
  actSetPageSize,
  actSetRunningPipelineIds,
} = pipelineSlice.actions;
export const pipelineSelector = (state: RootState) => state.Pipeline;
export default pipelineSlice.reducer;
