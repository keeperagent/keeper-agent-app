import { AgentTaskStatus } from "@/electron/type";
import { MESSAGE } from "@/electron/constant";
import { agentTaskDB } from "@/electron/database/agentTask";
import { agentTaskExecutionDB } from "@/electron/database/agentTaskExecution";
import { agentTaskDispatcher } from "@/electron/service/agentTaskDispatcher";
import { agentTaskExecutor } from "@/electron/service/agentTaskExecutor";
import { sendToRenderer } from "@/electron/main";
import type {
  IpcGetAgentTaskBoardPayload,
  IpcGetOneAgentTaskPayload,
  IpcDeleteAllAgentTaskPayload,
  IpcRetryFailedAgentTaskPayload,
  IpcCreateAgentTaskPayload,
  IpcUpdateAgentTaskPayload,
  IpcDeletePayload,
  IpcPauseAgentTaskPayload,
  IpcRerunAgentTaskPayload,
  IpcGetAgentAnalyticsPayload,
  IpcGetAgentTaskLogPayload,
  IpcGetLiveToolCallsPayload,
} from "@/electron/ipcTypes";
import { onIpc } from "./helpers";

export const agentTaskController = () => {
  onIpc<IpcGetAgentTaskBoardPayload>(
    MESSAGE.GET_AGENT_TASK_BOARD,
    MESSAGE.GET_AGENT_TASK_BOARD_RES,
    async (event, payload) => {
      const { requestId, listColumn, filter } = payload;
      const [result, err] = await agentTaskDB.getAgentTaskBoard(
        listColumn,
        filter,
      );
      event.reply(MESSAGE.GET_AGENT_TASK_BOARD_RES, {
        requestId,
        data: result,
        error: err?.message,
      });
    },
  );

  onIpc<IpcGetOneAgentTaskPayload>(
    MESSAGE.GET_ONE_AGENT_TASK,
    MESSAGE.GET_ONE_AGENT_TASK_RES,
    async (event, payload) => {
      const { id } = payload;
      const [task, err] = await agentTaskDB.getOneAgentTask(id);
      event.reply(MESSAGE.GET_ONE_AGENT_TASK_RES, {
        id,
        data: task,
        error: err?.message,
      });
    },
  );

  onIpc<IpcDeleteAllAgentTaskPayload>(
    MESSAGE.DELETE_ALL_AGENT_TASK,
    MESSAGE.DELETE_ALL_AGENT_TASK_RES,
    async (event, payload) => {
      const { listStatus, filter } = payload;
      const [count, err] = await agentTaskDB.deleteAllAgentTask(
        listStatus,
        filter,
      );
      event.reply(MESSAGE.DELETE_ALL_AGENT_TASK_RES, {
        data: count,
        error: err?.message,
      });
      sendToRenderer(MESSAGE.AGENT_TASK_CHANGED);
    },
  );

  onIpc<IpcRetryFailedAgentTaskPayload>(
    MESSAGE.RETRY_FAILED_AGENT_TASK,
    MESSAGE.RETRY_FAILED_AGENT_TASK_RES,
    async (event, payload) => {
      const [count, err] = await agentTaskDB.retryFailedTask(payload.id);
      event.reply(MESSAGE.RETRY_FAILED_AGENT_TASK_RES, {
        data: count,
        error: err?.message,
      });
      sendToRenderer(MESSAGE.AGENT_TASK_CHANGED);
      agentTaskDispatcher.dispatch();
    },
  );

  onIpc<IpcCreateAgentTaskPayload>(
    MESSAGE.CREATE_AGENT_TASK,
    MESSAGE.CREATE_AGENT_TASK_RES,
    async (event, payload) => {
      const { data } = payload;
      const [result, err] = await agentTaskDB.createAgentTask({
        ...data,
        status: AgentTaskStatus.INIT,
        retryCount: 0,
      });
      if (err) {
        event.reply(MESSAGE.CREATE_AGENT_TASK_RES, { error: err.message });
        return;
      }
      event.reply(MESSAGE.CREATE_AGENT_TASK_RES, { data: result });
      sendToRenderer(MESSAGE.AGENT_TASK_CHANGED);
      setTimeout(() => agentTaskDispatcher.dispatch(), 3000);
    },
  );

  onIpc<IpcUpdateAgentTaskPayload>(
    MESSAGE.UPDATE_AGENT_TASK,
    MESSAGE.UPDATE_AGENT_TASK_RES,
    async (event, payload) => {
      const { id, data } = payload;
      if (data.status === AgentTaskStatus.CANCELLED) {
        agentTaskExecutor.cancelTask(id);
      }
      const [result, err] = await agentTaskDB.updateAgentTask(id, data);
      if (err) {
        event.reply(MESSAGE.UPDATE_AGENT_TASK_RES, { error: err.message });
        return;
      }
      event.reply(MESSAGE.UPDATE_AGENT_TASK_RES, { data: result });
      sendToRenderer(MESSAGE.AGENT_TASK_CHANGED);
      agentTaskDispatcher.dispatch();
    },
  );

  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_AGENT_TASK,
    MESSAGE.DELETE_AGENT_TASK_RES,
    async (event, payload) => {
      const ids = payload?.data || [];
      for (const id of ids) {
        agentTaskExecutor.cancelTask(id);
      }
      const [result, err] = await agentTaskDB.deleteAgentTask(ids);
      if (err) {
        event.reply(MESSAGE.DELETE_AGENT_TASK_RES, { error: err.message });
        return;
      }
      event.reply(MESSAGE.DELETE_AGENT_TASK_RES, { data: result });
      sendToRenderer(MESSAGE.AGENT_TASK_CHANGED);
      agentTaskDispatcher.dispatch();
    },
  );

  onIpc<IpcPauseAgentTaskPayload>(
    MESSAGE.PAUSE_AGENT_TASK,
    MESSAGE.PAUSE_AGENT_TASK_RES,
    async (event, payload) => {
      const { id } = payload;
      agentTaskExecutor.pauseTask(id);
      event.reply(MESSAGE.PAUSE_AGENT_TASK_RES, { data: true });
    },
  );

  onIpc<IpcRerunAgentTaskPayload>(
    MESSAGE.RERUN_AGENT_TASK,
    MESSAGE.RERUN_AGENT_TASK_RES,
    async (event, payload) => {
      const { id } = payload;
      const [task, err] = await agentTaskDB.getOneAgentTask(id);
      if (err || !task) {
        event.reply(MESSAGE.RERUN_AGENT_TASK_RES, { error: "Task not found" });
        return;
      }
      const [result, createErr] = await agentTaskDB.createAgentTask({
        title: task.title,
        description: task.description,
        assignedAgentId: task.assignedAgentId,
        priority: task.priority,
        dueAt: task.dueAt,
        timeout: task.timeout,
        maxRetries: task.maxRetries,
        metadata: task.metadata,
        creatorType: task.creatorType,
        status: AgentTaskStatus.PAUSED,
        retryCount: 0,
      });
      if (createErr || !result) {
        event.reply(MESSAGE.RERUN_AGENT_TASK_RES, {
          error: createErr?.message,
        });
        return;
      }
      event.reply(MESSAGE.RERUN_AGENT_TASK_RES, { data: result });
      sendToRenderer(MESSAGE.AGENT_TASK_CHANGED);
    },
  );

  onIpc<IpcGetAgentAnalyticsPayload>(
    MESSAGE.GET_AGENT_ANALYTICS,
    MESSAGE.GET_AGENT_ANALYTICS_RES,
    async (event, payload) => {
      const { fromTimestamp } = payload;
      const [result] = await agentTaskDB.getAgentAnalytics(fromTimestamp);
      event.reply(MESSAGE.GET_AGENT_ANALYTICS_RES, { data: result });
    },
  );

  onIpc<IpcGetLiveToolCallsPayload>(
    MESSAGE.GET_LIVE_TOOL_CALLS,
    MESSAGE.GET_LIVE_TOOL_CALLS_RES,
    async (event, payload) => {
      const { taskId } = payload || {};
      const toolCalls = agentTaskExecutor.getLiveToolCalls(taskId);
      event.reply(MESSAGE.GET_LIVE_TOOL_CALLS_RES, { data: toolCalls });
    },
  );

  onIpc<IpcGetAgentTaskLogPayload>(
    MESSAGE.GET_AGENT_TASK_LOG,
    MESSAGE.GET_AGENT_TASK_LOG_RES,
    async (event, payload) => {
      const { taskId } = payload || {};
      const logs = await agentTaskExecutionDB.getListByTask(taskId);
      event.reply(MESSAGE.GET_AGENT_TASK_LOG_RES, { data: logs });
    },
  );
};
