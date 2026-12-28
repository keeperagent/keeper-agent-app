import { createSlice, PayloadAction, current } from "@reduxjs/toolkit";
import { IExtension } from "@/electron/type";
import { updateOrDelete } from "./util";

interface IExtensionState {
  listExtension: IExtension[];
  totalData: number;
  selectedExtension: IExtension | null;
}

const initialState: IExtensionState = {
  listExtension: [],
  totalData: 0,
  selectedExtension: null,
};

export const extensionSlice = createSlice({
  name: "Extension",
  initialState,
  reducers: {
    actSaveGetListExtension: (
      state: IExtensionState,
      action: PayloadAction<any>,
    ) => {
      const { payload } = action;
      state.listExtension = payload?.data;
      state.totalData = payload?.data?.length;
    },
    actSaveDeleteExtension: (
      state: IExtensionState,
      action: PayloadAction<IExtension>,
    ) => {
      const { payload } = action;
      const newListData = current(state.listExtension);

      state.listExtension = updateOrDelete(payload?.id as number, newListData);
    },
  },
});

export const { actSaveGetListExtension, actSaveDeleteExtension } =
  extensionSlice.actions;
export default extensionSlice.reducer;
