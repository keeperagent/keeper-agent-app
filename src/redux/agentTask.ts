import { createSlice, PayloadAction, current } from "@reduxjs/toolkit";
import _ from "lodash";
import { AGENT_TASK_COLUMNS } from "@/config/agentTask";
import { IAgentTask, IAgentTaskBoard } from "@/electron/type";

interface IAgentTaskState {
  taskBoard: IAgentTaskBoard;
  selectedTask: IAgentTask | null;
}

const initialState: IAgentTaskState = {
  taskBoard: { column: {}, runningCount: {} },
  selectedTask: null,
};

export const agentTaskSlice = createSlice({
  name: "AgentTask",
  initialState,
  reducers: {
    // the payload can have only some columns, e.g. only "Done" after a scroll
    actSaveAgentTaskBoard: (
      state: IAgentTaskState,
      action: PayloadAction<IAgentTaskBoard>,
    ) => {
      const { column, runningCount } = action.payload;
      state.taskBoard = {
        column: { ...state.taskBoard.column, ...column },
        runningCount,
      };
    },
    actSaveUpdateAgentTask: (
      state: IAgentTaskState,
      action: PayloadAction<IAgentTask>,
    ) => {
      const task = action.payload;
      const { column } = state.taskBoard;
      const oldColumn = Object.values(column).find((item) =>
        item.listTask.some(({ id }) => id === task.id),
      );
      const newKey = AGENT_TASK_COLUMNS.find(({ listStatus }) =>
        listStatus.includes(task.status!),
      )?.key;
      const newColumn = newKey && column[newKey];

      if (oldColumn && newColumn && oldColumn !== newColumn) {
        _.remove(oldColumn.listTask, ({ id }) => id === task.id);
        oldColumn.matchCount -= 1;
        oldColumn.totalCount -= 1;
        newColumn.listTask.unshift(task);
        newColumn.matchCount += 1;
        newColumn.totalCount += 1;
      } else if (oldColumn) {
        const index = _.findIndex(oldColumn.listTask, { id: task.id });
        oldColumn.listTask[index] = task;
      }

      if (state.selectedTask?.id === task.id) {
        state.selectedTask = task;
      }
    },
    actSaveSelectedTaskDetail: (
      state: IAgentTaskState,
      action: PayloadAction<{ id: number; task: IAgentTask | null }>,
    ) => {
      const { id, task } = action.payload;
      if (!state.selectedTask || state.selectedTask.id !== id) {
        return;
      }
      if (!_.isEqual(current(state.selectedTask), task)) {
        state.selectedTask = task;
      }
    },
    actSetSelectedTask: (
      state: IAgentTaskState,
      action: PayloadAction<IAgentTask | null>,
    ) => {
      state.selectedTask = action.payload;
    },
  },
});

export const {
  actSaveAgentTaskBoard,
  actSaveUpdateAgentTask,
  actSaveSelectedTaskDetail,
  actSetSelectedTask,
} = agentTaskSlice.actions;
export default agentTaskSlice.reducer;
