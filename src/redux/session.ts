import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { actUserLogout } from "./auth";

interface ISessionState {
  isMasterKeyUnlocked: boolean;
}

const initialState: ISessionState = {
  isMasterKeyUnlocked: false,
};

export const sessionSlice = createSlice({
  name: "Session",
  initialState,
  reducers: {
    actSetMasterKeyUnlocked: (
      state: ISessionState,
      action: PayloadAction<boolean>,
    ) => {
      state.isMasterKeyUnlocked = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(actUserLogout, (state) => {
      state.isMasterKeyUnlocked = false;
    });
  },
});

export const { actSetMasterKeyUnlocked } = sessionSlice.actions;
export default sessionSlice.reducer;
