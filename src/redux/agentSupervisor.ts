import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type {
  AgentRunInfo,
  AgentSupervisorState,
} from "@/electron/service/agentSupervisor";
import { AgentRunStatus, AgentRunType } from "@/electron/type";

interface IAgentSupervisorState {
  runs: AgentRunInfo[];
  isAgentBusy: boolean;
}

const initialState: IAgentSupervisorState = {
  runs: [],
  isAgentBusy: false,
};

export const agentSupervisorSlice = createSlice({
  name: "AgentSupervisor",
  initialState,
  reducers: {
    actSaveAgentSupervisorState: (
      state: IAgentSupervisorState,
      action: PayloadAction<AgentSupervisorState>,
    ) => {
      const runs = action.payload?.runs || [];
      state.runs = runs;
      state.isAgentBusy = runs.some(
        (run) =>
          run.status === AgentRunStatus.RUNNING &&
          run.type !== AgentRunType.PLATFORM_CHAT,
      );
    },
  },
});

export const { actSaveAgentSupervisorState } = agentSupervisorSlice.actions;

export default agentSupervisorSlice.reducer;
