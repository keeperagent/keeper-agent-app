import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { agentTaskService } from "@/electron/service/agentTask/service";
import { safeStringify } from "@/electron/agentCore/utils";
import { TOOL_KEYS } from "@/electron/constant";

const schema = z.object({
  id: z.number().describe("Task ID to delete"),
});

export const deleteAgentTaskTool = () =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.DELETE_AGENT_TASK,
    description:
      "Permanently delete an agent task by ID. Prefer setting status to cancelled over deleting unless the task should be fully removed.",
    schema: schema as any,
    func: async ({ id }: { id: number }) => {
      const [, err] = await agentTaskService.remove([id]);
      if (err) {
        throw new Error(`Failed to delete agent task: ${err.message}`);
      }

      return safeStringify({ success: true, deletedId: id });
    },
  });
