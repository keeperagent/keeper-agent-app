import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import {
  IAgentProfile,
  IChatTopic,
  IChatTopicContext,
  LLMProvider,
} from "@/electron/type";
import { RootState } from "./store";

export enum AGENT_LAYOUT_MODE {
  TRADE_OPTIMIZE = "TRADE_OPTIMIZE",
  CHAT_OPTIMIZE = "CHAT_OPTIMIZE",
}

export type IAgentContext = IChatTopicContext;

export type IOpenChat = {
  key: string;
  topicId: number | null;
};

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
  // "topic:12" for a topic, "3" for a new chat of agent 3
  agentContextMap: Record<string, IAgentContext>;
  // agent id -> the chat that is open
  openChatMap: Record<number, IOpenChat>;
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
  openChatMap: {},
  layoutMode: AGENT_LAYOUT_MODE.TRADE_OPTIMIZE,
  splitPercent: 50,
  analyticPeriod: null,
  chatListWidth: 280,
  agentStats: null,
};

const getTopicContextKey = (topicId: number): string => `topic:${topicId}`;

const getOpenChat = (state?: IAgentState): IOpenChat | null => {
  const profileId = state?.selectedAgentProfile?.id;
  return (profileId && state?.openChatMap?.[profileId]) || null;
};

const getContextKey = (state: IAgentState): string => {
  const topicId = getOpenChat(state)?.topicId;
  if (topicId) {
    return getTopicContextKey(topicId);
  }
  return String(state.selectedAgentProfile?.id || "");
};

const getAgentContext = (state?: IAgentState): IAgentContext => {
  if (!state) {
    return defaultAgentContext;
  }
  return state.agentContextMap?.[getContextKey(state)] || defaultAgentContext;
};

const ensureContext = (state: IAgentState): IAgentContext | null => {
  if (!state.selectedAgentProfile?.id) {
    return null;
  }
  if (!state.agentContextMap) {
    state.agentContextMap = {};
  }
  const contextKey = getContextKey(state);
  if (!state.agentContextMap[contextKey]) {
    state.agentContextMap[contextKey] = { ...defaultAgentContext };
  }
  return state.agentContextMap[contextKey];
};

const saveOpenChat = (
  state: IAgentState,
  agentProfileId: number,
  openChat: IOpenChat,
): void => {
  state.openChatMap = { ...state.openChatMap, [agentProfileId]: openChat };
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
    actOpenNewChat: (
      state: IAgentState,
      action: PayloadAction<{ agentProfileId: number; key: string }>,
    ) => {
      const { agentProfileId, key } = action.payload;
      const openTopicId = state.openChatMap?.[agentProfileId]?.topicId;
      const lastContext = openTopicId
        ? state.agentContextMap[getTopicContextKey(openTopicId)]
        : null;
      if (lastContext) {
        state.agentContextMap[agentProfileId] = {
          ...lastContext,
          tokenAddress: "",
        };
      }
      saveOpenChat(state, agentProfileId, { key, topicId: null });
    },
    actOpenTopic: (state: IAgentState, action: PayloadAction<IChatTopic>) => {
      const { id, agentProfileId, context } = action.payload;
      if (state.openChatMap?.[agentProfileId]?.topicId === id) {
        return;
      }
      const contextKey = getTopicContextKey(id);
      if (!state.agentContextMap[contextKey]) {
        state.agentContextMap[contextKey] = {
          ...(context ||
            state.agentContextMap[agentProfileId] ||
            defaultAgentContext),
        };
      }
      saveOpenChat(state, agentProfileId, { key: contextKey, topicId: id });
    },
    actSaveTopicOfNewChat: (
      state: IAgentState,
      action: PayloadAction<{ chatKey: string; topic: IChatTopic }>,
    ) => {
      const { chatKey, topic } = action.payload;
      const { id, agentProfileId } = topic;
      if (state.openChatMap?.[agentProfileId]?.key !== chatKey) {
        return;
      }
      state.agentContextMap[getTopicContextKey(id)] = {
        ...(state.agentContextMap[agentProfileId] || defaultAgentContext),
      };
      saveOpenChat(state, agentProfileId, { key: chatKey, topicId: id });
    },
    actRemoveTopicContext: (
      state: IAgentState,
      action: PayloadAction<number>,
    ) => {
      delete state.agentContextMap[getTopicContextKey(action.payload)];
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
  actOpenNewChat,
  actOpenTopic,
  actSaveTopicOfNewChat,
  actRemoveTopicContext,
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

export { LLMProvider, getAgentContext, getOpenChat };

export const agentSelector = (state: RootState) => state.Agent;
export default agentSlice.reducer;
