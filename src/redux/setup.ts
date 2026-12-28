import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { ISetupStatus } from "@/electron/type";

export interface ISetupState {
  status: ISetupStatus | null;
  wasIncomplete: boolean;
}

const initialState: ISetupState = {
  status: null,
  wasIncomplete: false,
};

export const setupSlice = createSlice({
  name: "Setup",
  initialState,
  reducers: {
    actSaveSetupStatus: (
      state: ISetupState,
      action: PayloadAction<ISetupStatus>,
    ) => {
      state.status = action.payload;
    },
    actSetWasIncomplete: (
      state: ISetupState,
      action: PayloadAction<boolean>,
    ) => {
      state.wasIncomplete = action.payload;
    },
  },
});

export const { actSaveSetupStatus, actSetWasIncomplete } = setupSlice.actions;
export default setupSlice.reducer;
