// Tool access for the Workflow Agent: hides the tools that are not allowed yet
import { createMiddleware } from "langchain";
import { ToolMessage } from "@langchain/core/messages";
import { logEveryWhere } from "@/electron/service/util";
import type { WorkflowBuildState } from "@/electron/workflowAgent/buildSteps/buildState";
import {
  checkToolCall,
  listAllowedTools,
  recordToolCall,
} from "@/electron/workflowAgent/toolAccess";

const createErrorMessage = (request: any, message: string) =>
  new ToolMessage({
    content: `Error: ${message}`,
    tool_call_id: request?.toolCall?.id || "",
    name: request?.toolCall?.name || "",
    status: "error",
  });

export const createWorkflowToolAccessMiddleware = (
  state: WorkflowBuildState,
  signal?: AbortSignal,
) =>
  createMiddleware({
    name: "WorkflowToolAccess",
    wrapModelCall: async (request: any, handler: any) => {
      const allowed = listAllowedTools(state);
      const tools = (request.tools || []).filter((tool: any) =>
        allowed.has(tool?.name || ""),
      );
      return handler({ ...request, tools });
    },
    wrapToolCall: async (request: any, handler: any) => {
      const toolName = request?.toolCall?.name || "";
      const blockedReason = checkToolCall(
        state,
        toolName,
        request?.toolCall?.args,
      );
      if (blockedReason) {
        logEveryWhere({
          message: `[WorkflowToolAccess] blocked ${toolName}: ${blockedReason}`,
        });
        return createErrorMessage(request, blockedReason);
      }

      try {
        const result = await handler(request);
        const isError =
          ToolMessage.isInstance(result) && result.status === "error";
        recordToolCall(state, toolName, isError);
        return result;
      } catch (err: any) {
        // the user pressed Stop
        if (signal?.aborted) {
          throw err;
        }
        const message = err?.message || String(err);
        logEveryWhere({
          message: `[WorkflowToolAccess] ${toolName} error: ${message}`,
        });
        recordToolCall(state, toolName, true);
        return createErrorMessage(request, message);
      }
    },
  });
