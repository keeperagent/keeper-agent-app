import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import {
  AgentTaskStatus,
  AgentTaskPriority,
  type IAgentTask,
  type IAgentTaskChange,
} from "@/electron/type";
import { agentTaskDB } from "@/electron/database/agentTask";
import {
  agentTaskService,
  getRefusedMessage,
} from "@/electron/service/agentTask/service";
import { getDropAction } from "@/electron/service/agentTask/rule";
import { safeStringify } from "@/electron/agentCore/utils";
import { TOOL_KEYS } from "@/electron/constant";

const PRIORITY_MAP: Record<string, AgentTaskPriority> = {
  low: AgentTaskPriority.LOW,
  medium: AgentTaskPriority.MEDIUM,
  high: AgentTaskPriority.HIGH,
  urgent: AgentTaskPriority.URGENT,
};

const STATUS_MAP: Record<string, AgentTaskStatus> = {
  init: AgentTaskStatus.INIT,
  done: AgentTaskStatus.DONE,
  failed: AgentTaskStatus.FAILED,
  cancelled: AgentTaskStatus.CANCELLED,
};

const schema = z.object({
  id: z.number().describe("Task ID to update"),
  title: z.string().optional().describe("New task title"),
  description: z.string().optional().describe("New task description"),
  priority: z
    .enum(["low", "medium", "high", "urgent"])
    .optional()
    .describe("New priority"),
  status: z
    .enum(["init", "done", "failed", "cancelled"])
    .optional()
    .describe(
      "New status. Use init to run the task again (a running task is paused), done/failed/cancelled to close it. A running task can only be paused or cancelled.",
    ),
  assignedAgentId: z
    .number()
    .optional()
    .describe("Reassign task to a different agent registry ID"),
  isPinned: z.boolean().optional().describe("Pin or unpin the task"),
  result: z
    .string()
    .optional()
    .describe("Task result as a JSON string or plain text"),
  errorMessage: z.string().optional().describe("Error details if task failed"),
});

const changeStatus = async (
  task: IAgentTask,
  newStatus: AgentTaskStatus,
  data: IAgentTaskChange,
): Promise<[IAgentTask | null, Error | null]> => {
  const action = getDropAction(task.status!, newStatus);
  if (!action) {
    return [null, new Error(getRefusedMessage(task, newStatus))];
  }
  return agentTaskService.send(task.id!, action, { data });
};

export const updateAgentTaskTool = () =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.UPDATE_AGENT_TASK,
    description:
      "Update an agent task. Can change title, description, priority, status, assigned agent, pin state, result, or error message. " +
      "Status can be set to init (re-queue), done, failed, or cancelled.",
    schema: schema as any,
    func: async ({
      id,
      title,
      description,
      priority,
      status,
      assignedAgentId,
      isPinned,
      result,
      errorMessage,
    }: {
      id: number;
      title?: string;
      description?: string;
      priority?: string;
      status?: string;
      assignedAgentId?: number;
      isPinned?: boolean;
      result?: string;
      errorMessage?: string;
    }) => {
      const updateData: IAgentTaskChange = {};

      if (title !== undefined) {
        updateData.title = title;
      }
      if (description !== undefined) {
        updateData.description = description;
      }
      if (priority !== undefined) {
        const mappedPriority = PRIORITY_MAP[priority];
        if (mappedPriority !== undefined) {
          updateData.priority = mappedPriority;
        }
      }
      if (assignedAgentId !== undefined) {
        updateData.assignedAgentId = assignedAgentId;
      }
      if (isPinned !== undefined) {
        updateData.isPinned = isPinned;
      }
      if (result !== undefined) {
        try {
          updateData.result = JSON.parse(result);
        } catch {
          updateData.result = { value: result };
        }
      }
      if (errorMessage !== undefined) {
        updateData.errorMessage = errorMessage;
      }

      const [task, taskErr] = await agentTaskDB.getOneAgentTask(id);
      if (taskErr || !task?.status) {
        throw new Error(`Task #${id} not found`);
      }
      const newStatus = STATUS_MAP[status || ""] || task.status;
      const [updated, err] =
        newStatus === task.status
          ? await agentTaskService.edit(id, updateData)
          : await changeStatus(task, newStatus, updateData);
      if (err) {
        throw new Error(`Failed to update agent task: ${err.message}`);
      }

      return safeStringify({ success: true, task: updated });
    },
  });
