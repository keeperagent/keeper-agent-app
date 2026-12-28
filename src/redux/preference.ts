import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { IPreference } from "@/electron/type";

interface IPreferenceState {
  preference: IPreference | null;
  showResourceHelpAlert: boolean;
  showCampaignHelpAlert: boolean;
  showUploadWalletHelpAlert: boolean;
  showUploadResourceHelpAlert: boolean;
  showUploadWorkflowHelpAlert: boolean;
  showPreferenceHelpAlert: boolean;
}

const initialState: IPreferenceState = {
  preference: null,
  showResourceHelpAlert: true,
  showCampaignHelpAlert: true,
  showUploadWalletHelpAlert: true,
  showUploadResourceHelpAlert: true,
  showUploadWorkflowHelpAlert: true,
  showPreferenceHelpAlert: true,
};

export const preferenceSlice = createSlice({
  name: "Preference",
  initialState,
  reducers: {
    actSaveGetOnePreference: (
      state: IPreferenceState,
      action: PayloadAction<IPreference>,
    ) => {
      const { payload } = action;
      state.preference = payload;
    },
    actSaveUpdatePreference: (
      state: IPreferenceState,
      action: PayloadAction<IPreference>,
    ) => {
      const { payload } = action;
      state.preference = payload;
    },
    actSetShouldShowResourceHelpAlert: (
      state: IPreferenceState,
      action: PayloadAction<boolean>,
    ) => {
      state.showResourceHelpAlert = action.payload;
    },
    actSetShouldShowUploadWalletHelpAlert: (
      state: IPreferenceState,
      action: PayloadAction<boolean>,
    ) => {
      state.showUploadWalletHelpAlert = action.payload;
    },
    actSetShouldShowUploadWorkflowHelpAlert: (
      state: IPreferenceState,
      action: PayloadAction<boolean>,
    ) => {
      state.showUploadWorkflowHelpAlert = action.payload;
    },
    actSetShouldShowUploadResourceHelpAlert: (
      state: IPreferenceState,
      action: PayloadAction<boolean>,
    ) => {
      state.showUploadResourceHelpAlert = action.payload;
    },
    actSetShowPreferenceHelpAlert: (
      state: IPreferenceState,
      action: PayloadAction<boolean>,
    ) => {
      state.showPreferenceHelpAlert = action.payload;
    },
  },
});

export const {
  actSaveGetOnePreference,
  actSaveUpdatePreference,
  actSetShouldShowResourceHelpAlert,
  actSetShouldShowUploadWalletHelpAlert,
  actSetShouldShowUploadWorkflowHelpAlert,
  actSetShouldShowUploadResourceHelpAlert,
  actSetShowPreferenceHelpAlert,
} = preferenceSlice.actions;
export default preferenceSlice.reducer;
