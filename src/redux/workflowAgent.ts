import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export type IWorkflowAgentReferences = {
  workflowIds: number[];
  groupIds: number[];
};

export type IWorkflowAgentState = {
  agentReferencesByWorkflowId: Record<number, IWorkflowAgentReferences>;
};

const initialState: IWorkflowAgentState = {
  agentReferencesByWorkflowId: {},
};

export const workflowAgentSlice = createSlice({
  name: "WorkflowAgent",
  initialState,
  reducers: {
    actSetAgentReferences: (
      state: IWorkflowAgentState,
      action: PayloadAction<{
        workflowId: number;
        references: IWorkflowAgentReferences;
      }>,
    ) => {
      const { workflowId, references } = action.payload;
      if (
        references.workflowIds.length === 0 &&
        references.groupIds.length === 0
      ) {
        delete state.agentReferencesByWorkflowId[workflowId];
      } else {
        state.agentReferencesByWorkflowId[workflowId] = references;
      }
    },
    actClearAgentReferences: (
      state: IWorkflowAgentState,
      action: PayloadAction<number[]>,
    ) => {
      action.payload.forEach((workflowId) => {
        delete state.agentReferencesByWorkflowId[workflowId];
      });
    },
  },
});

export const { actSetAgentReferences, actClearAgentReferences } =
  workflowAgentSlice.actions;
export default workflowAgentSlice.reducer;
