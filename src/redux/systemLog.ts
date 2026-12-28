import dayjs from "dayjs";
import { createSlice, current, PayloadAction } from "@reduxjs/toolkit";
import { LOG_TYPE } from "@/electron/constant";
import { IStructuredLogPayload } from "@/electron/type";

export type ILogMessage = {
  workflowId: number;
  campaignId: number;
  message: string;
  id: string;
  time: string;
  campaignName?: string;
  workflowName?: string;
  threadId?: string;
  type?: LOG_TYPE;
};

export type IRawLog = {
  id: string;
  message: string;
};

const MAX_LOGS = 5000;

// most errors are logged without a type, so look at the text
const getLogType = (content: IStructuredLogPayload): LOG_TYPE | undefined => {
  if (!content?.type && /\b(error|failed)\b/i.test(content?.message || "")) {
    return LOG_TYPE.ERROR;
  }
  return content?.type;
};

const parseLog = (rawLog: IRawLog): ILogMessage | null => {
  let content: IStructuredLogPayload;
  try {
    content = JSON.parse(rawLog?.message || "{}");
  } catch {
    return null;
  }

  return {
    id: rawLog?.id,
    workflowId: content?.workflowId || 0,
    campaignId: content?.campaignId || 0,
    message: content?.message || "",
    time: dayjs(content?.time || Date.now()).format("HH:mm:ss"),
    campaignName: content?.campaignName,
    workflowName: content?.workflowName,
    threadId: content?.threadId != null ? String(content.threadId) : undefined,
    type: getLogType(content),
  };
};

interface ISystemLogState {
  logs: ILogMessage[];
  isShowLog: boolean;
  isFilterByWorkflow: boolean;
}

const initialState: ISystemLogState = {
  logs: [],
  isShowLog: false,
  isFilterByWorkflow: true,
};

export const systemLogSlice = createSlice({
  name: "SystemLog",
  initialState,
  reducers: {
    actAppendLogs: (
      state: ISystemLogState,
      action: PayloadAction<IRawLog[]>,
    ) => {
      const newLogs = action.payload
        .map(parseLog)
        .filter((log): log is ILogMessage => log !== null);
      if (newLogs.length === 0) {
        return;
      }
      state.logs = [...current(state.logs), ...newLogs].slice(-MAX_LOGS);
    },
    actSetIsShowLog: (
      state: ISystemLogState,
      action: PayloadAction<boolean>,
    ) => {
      const { payload } = action;
      state.isShowLog = payload;
    },
    actSetIsFilterByWorkflow: (
      state: ISystemLogState,
      action: PayloadAction<boolean>,
    ) => {
      state.isFilterByWorkflow = action.payload;
    },
  },
});

export const { actAppendLogs, actSetIsShowLog, actSetIsFilterByWorkflow } =
  systemLogSlice.actions;
export default systemLogSlice.reducer;
