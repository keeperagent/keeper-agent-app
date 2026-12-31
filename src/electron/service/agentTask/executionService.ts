import { agentTaskExecutionDB } from "@/electron/database/agentTaskExecution";
import {
  AgentTaskExecutionStatus,
  type IAgentTaskExecution,
} from "@/electron/type";
import {
  MAX_ERROR_LENGTH,
  MAX_RESULT_LENGTH,
  serializeToolCalls,
  toSafeText,
  type IToolCallEntry,
} from "@/electron/service/executionHistoryService";

export type IFinishAttemptInput = {
  status: AgentTaskExecutionStatus;
  result?: string;
  errorMessage?: string;
  toolCalls?: IToolCallEntry[];
};

class AgentTaskExecutionService {
  startAttempt = async (
    taskId: number,
    agentProfileId: number,
    attempt: number,
  ): Promise<number | null> => {
    const [execution] = await agentTaskExecutionDB.createExecution({
      taskId,
      agentProfileId,
      attempt,
      status: AgentTaskExecutionStatus.RUNNING,
      startedAt: Date.now(),
    });
    return execution?.id || null;
  };

  finishAttempt = async (
    executionId: number | null,
    input: IFinishAttemptInput,
  ): Promise<void> => {
    if (!executionId) {
      return;
    }
    const patch: Partial<IAgentTaskExecution> = {
      status: input.status,
      finishedAt: Date.now(),
    };
    let isTruncated = false;
    if (input.result) {
      const safe = toSafeText(input.result, MAX_RESULT_LENGTH);
      patch.result = safe.text;
      isTruncated = isTruncated || safe.isTruncated;
    }
    if (input.errorMessage) {
      const safe = toSafeText(input.errorMessage, MAX_ERROR_LENGTH);
      patch.errorMessage = safe.text;
      isTruncated = isTruncated || safe.isTruncated;
    }
    const toolCalls = serializeToolCalls(input.toolCalls || []);
    if (toolCalls) {
      patch.toolCalls = toolCalls.text;
      isTruncated = isTruncated || toolCalls.isTruncated;
    }
    patch.isTruncated = isTruncated;
    await agentTaskExecutionDB.updateExecution(executionId, patch);
  };

  recoverOnStartup = async (): Promise<void> => {
    await agentTaskExecutionDB.recoverOnStartup();
  };
}

export const agentTaskExecutionService = new AgentTaskExecutionService();
