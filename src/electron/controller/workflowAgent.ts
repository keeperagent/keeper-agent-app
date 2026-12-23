import { MESSAGE } from "@/electron/constant";
import { workflowAgentBridge } from "@/electron/chatGateway/workflowAgentBridge";
import type {
  IpcWorkflowAgentAnswerPayload,
  IpcWorkflowAgentCanvasUpdatePayload,
  IpcWorkflowAgentRunPayload,
  IpcWorkflowAgentSessionPayload,
  IpcWorkflowAgentResetPayload,
  IpcWorkflowAgentLoadConversationPayload,
} from "@/electron/ipcTypes";
import { workflowDB } from "@/electron/database/workflow";
import { workflowGroupDB } from "@/electron/database/workflowGroup";
import { onIpc } from "./helpers";
import { getWorkflowAgentSystemPrompt } from "@/electron/agentCore/workflowAgent";

export const workflowAgentController = () => {
  onIpc(
    MESSAGE.GET_WORKFLOW_AGENT_SYSTEM_PROMPT,
    MESSAGE.GET_WORKFLOW_AGENT_SYSTEM_PROMPT_RES,
    async (event) => {
      const systemPrompt = await getWorkflowAgentSystemPrompt();
      event.reply(MESSAGE.GET_WORKFLOW_AGENT_SYSTEM_PROMPT_RES, {
        data: { systemPrompt },
      });
    },
  );

  onIpc(
    MESSAGE.WORKFLOW_AGENT_CHECK_READY,
    MESSAGE.WORKFLOW_AGENT_CHECK_READY_RES,
    async (event) => {
      const data = await workflowAgentBridge.checkReady();
      event.reply(MESSAGE.WORKFLOW_AGENT_CHECK_READY_RES, { data });
    },
  );

  onIpc<IpcWorkflowAgentRunPayload>(
    MESSAGE.WORKFLOW_AGENT_RUN,
    MESSAGE.WORKFLOW_AGENT_RUN_RES,
    async (event, payload) => {
      const result = await workflowAgentBridge.run(payload, event);
      event.reply(MESSAGE.WORKFLOW_AGENT_RUN_RES, {
        data: { sessionId: payload?.sessionId, ...result },
      });
    },
  );

  onIpc<IpcWorkflowAgentAnswerPayload>(
    MESSAGE.WORKFLOW_AGENT_ANSWER,
    MESSAGE.WORKFLOW_AGENT_ANSWER_RES,
    async (event, payload) => {
      const accepted = workflowAgentBridge.answer(
        payload?.sessionId,
        payload?.interactionId,
        payload?.answer,
      );
      event.reply(MESSAGE.WORKFLOW_AGENT_ANSWER_RES, { data: accepted });
    },
  );

  onIpc<IpcWorkflowAgentCanvasUpdatePayload>(
    MESSAGE.WORKFLOW_AGENT_CANVAS_UPDATE,
    MESSAGE.WORKFLOW_AGENT_CANVAS_UPDATE_RES,
    async (event, payload) => {
      workflowAgentBridge.updateCanvas(payload?.sessionId, payload?.canvas);
      event.reply(MESSAGE.WORKFLOW_AGENT_CANVAS_UPDATE_RES, { data: true });
    },
  );

  onIpc<IpcWorkflowAgentSessionPayload>(
    MESSAGE.WORKFLOW_AGENT_STOP,
    MESSAGE.WORKFLOW_AGENT_STOP_RES,
    async (event, payload) => {
      workflowAgentBridge.stop(payload?.sessionId);
      event.reply(MESSAGE.WORKFLOW_AGENT_STOP_RES, { data: true });
    },
  );

  onIpc<IpcWorkflowAgentResetPayload>(
    MESSAGE.WORKFLOW_AGENT_RESET,
    MESSAGE.WORKFLOW_AGENT_RESET_RES,
    async (event, payload) => {
      await workflowAgentBridge.reset(
        payload?.sessionId,
        payload?.workflowIdToClearChat,
      );
      event.reply(MESSAGE.WORKFLOW_AGENT_RESET_RES, { data: true });
    },
  );

  onIpc<IpcWorkflowAgentLoadConversationPayload>(
    MESSAGE.WORKFLOW_AGENT_LOAD_CONVERSATION,
    MESSAGE.WORKFLOW_AGENT_LOAD_CONVERSATION_RES,
    async (event, payload) => {
      const { messages, hasMore } = await workflowAgentBridge.loadConversation(
        payload?.sessionId,
        payload?.workflowId,
        payload?.before,
        payload?.limit,
      );
      event.reply(MESSAGE.WORKFLOW_AGENT_LOAD_CONVERSATION_RES, {
        data: {
          sessionId: payload?.sessionId,
          workflowId: payload?.workflowId,
          requestId: payload?.requestId,
          messages,
          hasMore,
        },
      });
    },
  );

  // reference pickers, ids and names only, so they never touch the Workflow page's paginated list in Redux
  onIpc(
    MESSAGE.GET_WORKFLOW_AGENT_REFERENCES,
    MESSAGE.GET_WORKFLOW_AGENT_REFERENCES_RES,
    async (event) => {
      const [[workflows], [groups]] = await Promise.all([
        workflowDB.getWorkflowNames(),
        workflowGroupDB.getWorkflowGroupNames(),
      ]);
      event.reply(MESSAGE.GET_WORKFLOW_AGENT_REFERENCES_RES, {
        data: { workflows, groups },
      });
    },
  );
};
