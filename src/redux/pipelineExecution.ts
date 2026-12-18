import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { IPipelineExecution } from "@/electron/type";
import { RootState } from "./store";
import { DEFAULT_PAGE_SIZE, getNewPageSize } from "./util";

interface IPipelineExecutionState {
  listExecution: IPipelineExecution[];
  page: number;
  pageSize: number;
  totalData: number;
}

const initialState: IPipelineExecutionState = {
  listExecution: [],
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  totalData: 0,
};

export const pipelineExecutionSlice = createSlice({
  name: "PipelineExecution",
  initialState,
  reducers: {
    actSaveGetListPipelineExecution: (
      state: IPipelineExecutionState,
      action: PayloadAction<any>,
    ) => {
      const { payload } = action;
      state.listExecution = payload?.data || [];
      state.page = payload?.page || 1;
      state.pageSize = getNewPageSize(state.pageSize, payload?.pageSize);
      state.totalData = payload?.totalData || 0;
    },
    actSetPipelineExecutionPageSize: (
      state: IPipelineExecutionState,
      action: PayloadAction<number>,
    ) => {
      state.pageSize = getNewPageSize(state.pageSize, action.payload);
    },
  },
});

export const {
  actSaveGetListPipelineExecution,
  actSetPipelineExecutionPageSize,
} = pipelineExecutionSlice.actions;
export const pipelineExecutionSelector = (state: RootState) =>
  state.PipelineExecution;
export default pipelineExecutionSlice.reducer;
