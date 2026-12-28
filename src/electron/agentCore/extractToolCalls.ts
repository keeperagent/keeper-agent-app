import { normalizeAgentMessageContent } from "@/service/agentMessageContent";
import type { IToolCallEntry } from "@/electron/service/executionHistoryService";

// the tools an agent used, read from the messages of its answer
export const extractToolCalls = (listMessage: any[]): IToolCallEntry[] => {
  const mapToolCall = new Map<string, IToolCallEntry>();
  for (const message of listMessage || []) {
    for (const toolCall of message?.tool_calls || []) {
      const runId = toolCall?.id || `${mapToolCall.size}`;
      mapToolCall.set(runId, {
        runId,
        toolName: toolCall?.name || "",
        input: toolCall?.args || {},
        state: "running",
      });
    }
    const resultOfRunId = message?.tool_call_id;
    const entry = resultOfRunId ? mapToolCall.get(resultOfRunId) : undefined;
    if (entry) {
      entry.result = normalizeAgentMessageContent(message?.content);
      entry.state = message?.status === "error" ? "error" : "done";
    }
  }
  return [...mapToolCall.values()];
};
