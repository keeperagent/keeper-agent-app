import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { IAgentProfile, LLMProvider } from "@/electron/type";
import { RootState } from "./store";

export enum AGENT_LAYOUT_MODE {
  TRADE_OPTIMIZE = "TRADE_OPTIMIZE",
  CHAT_OPTIMIZE = "CHAT_OPTIMIZE",
}

export interface IAgentContext {
  chainKey: string;
  nodeEndpointGroupId: number | null;
  tokenAddress: string;
  campaignId: number | null;
  listProfileId: number[] | null;
  isAllWallet: boolean;
}

export const defaultAgentContext: IAgentContext = {
  chainKey: "",
  nodeEndpointGroupId: null,
  tokenAddress: "",
  campaignId: null,
  listProfileId: [],
  isAllWallet: false,
};

interface IAgentState {
  activeTab: string;
  selectedAgentProfile: IAgentProfile | null;
  agentContextMap: Record<number, IAgentContext>;
  layoutMode: AGENT_LAYOUT_MODE;
  splitPercent: number;
  analyticPeriod: number | null;
  chatListWidth: number;
  agentStats: {
    subAgentsCount: number;
    toolsCount: number;
    skillsCount: number;
  } | null;
}

const initialState: IAgentState = {
  activeTab: "",
  selectedAgentProfile: null,
  agentContextMap: {},
  layoutMode: AGENT_LAYOUT_MODE.TRADE_OPTIMIZE,
  splitPercent: 50,
  analyticPeriod: null,
  chatListWidth: 280,
  agentStats: null,
};

const ensureContext = (state: IAgentState): IAgentContext | null => {
  const profileId = state.selectedAgentProfile?.id;
  if (!profileId) {
    return null;
  }
  if (!state.agentContextMap) {
    state.agentContextMap = {};
  }
  if (!state.agentContextMap[profileId]) {
    state.agentContextMap[profileId] = { ...defaultAgentContext };
  }
  return state.agentContextMap[profileId];
};

export const agentSlice = createSlice({
  name: "Agent",
  initialState,
  reducers: {
    actSaveSelectedAgentProfile: (
      state: IAgentState,
      action: PayloadAction<IAgentProfile | null>,
    ) => {
      state.selectedAgentProfile = action.payload;
      state.agentStats = null;
      const profile = action.payload;
      if (profile?.id && !state.agentContextMap[profile.id]) {
        state.agentContextMap[profile.id] = {
          chainKey: profile.chainKey || "",
          nodeEndpointGroupId: profile.nodeEndpointGroupId || null,
          tokenAddress: "",
          campaignId: profile.campaignId || null,
          listProfileId: profile.profileIds || [],
          isAllWallet: profile.isAllWallet || false,
        };
      }
    },
    actSaveChainKey: (state: IAgentState, action: PayloadAction<string>) => {
      const context = ensureContext(state);
      if (!context) {
        return;
      }
      context.chainKey = action.payload;
    },
    actSaveNodeEndpointGroupId: (
      state: IAgentState,
      action: PayloadAction<number | null>,
    ) => {
      const context = ensureContext(state);
      if (!context) {
        return;
      }
      context.nodeEndpointGroupId = action.payload;
    },
    actSaveTokenAddress: (
      state: IAgentState,
      action: PayloadAction<string>,
    ) => {
      const context = ensureContext(state);
      if (!context) {
        return;
      }
      context.tokenAddress = action.payload;
    },
    actSaveCampaignId: (
      state: IAgentState,
      action: PayloadAction<number | null>,
    ) => {
      const context = ensureContext(state);
      if (!context) {
        return;
      }
      context.campaignId = action.payload;
    },
    actSaveListProfileId: (
      state: IAgentState,
      action: PayloadAction<number[] | null>,
    ) => {
      const context = ensureContext(state);
      if (!context) {
        return;
      }
      context.listProfileId = action.payload;
    },
    actSaveIsAllWallet: (
      state: IAgentState,
      action: PayloadAction<boolean>,
    ) => {
      const context = ensureContext(state);
      if (!context) {
        return;
      }
      context.isAllWallet = action.payload;
    },
    actSetActiveTab: (state: IAgentState, action: PayloadAction<string>) => {
      state.activeTab = action.payload;
    },
    actSetLayoutMode: (
      state: IAgentState,
      action: PayloadAction<AGENT_LAYOUT_MODE>,
    ) => {
      state.layoutMode = action.payload;
    },
    actSetSplitPercent: (state: IAgentState, action: PayloadAction<number>) => {
      state.splitPercent = action.payload;
    },
    actSetAnalyticPeriod: (
      state: IAgentState,
      action: PayloadAction<number>,
    ) => {
      state.analyticPeriod = action.payload;
    },
    actSetChatListWidth: (
      state: IAgentState,
      action: PayloadAction<number>,
    ) => {
      state.chatListWidth = action.payload;
    },
    actSaveAgentStats: (
      state: IAgentState,
      action: PayloadAction<{
        subAgentsCount: number;
        toolsCount: number;
        skillsCount: number;
      } | null>,
    ) => {
      state.agentStats = action.payload;
    },
  },
  extraReducers: (builder) => {
    // Keep selectedAgentProfile fresh when the profile is updated
    builder.addMatcher(
      (action) => action.type === "AgentProfile/actSaveUpdateAgentProfile",
      (state, action: PayloadAction<IAgentProfile>) => {
        if (state.selectedAgentProfile?.id === action.payload?.id) {
          state.selectedAgentProfile = action.payload;
        }
      },
    );
  },
});

export const {
  actSaveSelectedAgentProfile,
  actSaveChainKey,
  actSaveNodeEndpointGroupId,
  actSaveTokenAddress,
  actSaveCampaignId,
  actSaveListProfileId,
  actSaveIsAllWallet,
  actSetActiveTab,
  actSetLayoutMode,
  actSetSplitPercent,
  actSetAnalyticPeriod,
  actSetChatListWidth,
  actSaveAgentStats,
} = agentSlice.actions;

export { LLMProvider };

export const agentSelector = (state: RootState) => state.Agent;
export default agentSlice.reducer;
