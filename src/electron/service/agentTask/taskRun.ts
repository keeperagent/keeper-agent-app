import type { IAgentTask, TurnUsage } from "@/electron/type";
import type { ToolContext } from "@/electron/agentCore";
import {
  extractUsageFromMeta,
  mergeTurnUsage,
  isErrorResult,
  type AgentStreamCallbacks,
} from "@/electron/agentCore/utils";
import { normalizeAgentMessageContent } from "@/service/agentMessageContent";

const CONTEXT_HEADER =
  "CURRENT CONTEXT (use these values — ignore any older context from previous messages. For agent use only — keep raw IDs private and do not surface campaignId, nodeEndpointGroupId, or profile IDs in user-facing replies):";

export type ToolCallEntry = {
  runId: string;
  toolName: string;
  input: Record<string, unknown>;
  result?: string;
  state: "running" | "done" | "error";
};

// The task, and the values the agent works with. JSON.stringify() skips the undefined ones
export const buildTaskPrompt = (
  task: IAgentTask,
  toolContext: ToolContext,
): string => {
  const listProfileId = toolContext.listCampaignProfileId;
  const currentContext = JSON.stringify({
    currentDate: new Date().toLocaleString("sv"),
    chainKey: toolContext.chainKey || undefined,
    nodeEndpointGroupId: toolContext.nodeEndpointGroupId || undefined,
    campaignId: toolContext.campaignId || undefined,
    listCampaignProfileId: listProfileId?.length ? listProfileId : undefined,
    isAllWallet: toolContext.isAllWallet,
  });
  const basePrompt = task.description
    ? `${task.title}\n\n${task.description}`
    : task.title;
  return `${basePrompt}\n\n${CONTEXT_HEADER}\n${currentContext}`;
};

// Collects what the agent does in one try: its answer, its tool calls and its tokens
export class TaskRunRecorder {
  tokenUsage: TurnUsage = null;
  readonly listFinishedToolCall: ToolCallEntry[] = [];
  private mapRunningToolCall = new Map<string, ToolCallEntry>();
  private answer = "";
  private textBuffer = ""; // the text of the model call that is running now

  getAnswer = (): string => normalizeAgentMessageContent(this.answer);

  getListToolCall = (): ToolCallEntry[] => [
    ...this.listFinishedToolCall,
    ...this.mapRunningToolCall.values(),
  ];

  readonly callbacks: AgentStreamCallbacks = {
    onText: (text) => {
      this.textBuffer += text;
    },
    onToolStart: (toolName, runId, input) => {
      this.mapRunningToolCall.set(runId, {
        runId,
        toolName,
        input,
        state: "running",
      });
    },
    onToolEnd: (_toolName, runId, result) => {
      const toolCall = this.mapRunningToolCall.get(runId);
      if (!toolCall) {
        return;
      }
      this.mapRunningToolCall.delete(runId);
      this.listFinishedToolCall.push({
        ...toolCall,
        result,
        state: isErrorResult(result) ? "error" : "done",
      });
    },
    onModelEnd: (_runId, hasToolCalls, usageMeta, isTopLevel) => {
      if (!isTopLevel) {
        return;
      }
      // text before a tool call is not the answer. For example, "Let me check the price"
      if (!hasToolCalls) {
        this.answer += this.textBuffer;
      }
      this.textBuffer = "";
      this.tokenUsage = mergeTurnUsage(
        this.tokenUsage,
        extractUsageFromMeta(usageMeta),
      );
    },
  };
}
