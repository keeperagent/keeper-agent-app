import { HumanMessage } from "@langchain/core/messages";
import {
  AgentTaskStatus,
  AgentTaskExecutionStatus,
  AgentRunType,
  AgentStopReason,
  TurnUsage,
} from "@/electron/type";
import type { IAgentTask, IAgentProfile } from "@/electron/type";
import { agentTaskDB } from "@/electron/database/agentTask";
import { agentProfileDB } from "@/electron/database/agentProfile";
import { agentTaskExecutionService } from "@/electron/service/agentTaskExecutionService";
import { logEveryWhere } from "@/electron/service/util";
import { agentSupervisor } from "@/electron/service/agentSupervisor";
import { sendToRenderer } from "@/electron/main";
import { MESSAGE } from "@/electron/constant";
import {
  createAgentFromProfile,
  ToolContext,
  type MainAgent,
} from "@/electron/agentCore";
import {
  extractUsageFromMeta,
  mergeTurnUsage,
  isErrorResult,
  consumeAgentStream,
} from "@/electron/agentCore/utils";
import { normalizeAgentMessageContent } from "@/service/agentMessageContent";

const DEFAULT_TASK_TIMEOUT_MINUTES = 30;

type ToolCallEntry = {
  runId: string;
  toolName: string;
  input: Record<string, unknown>;
  result?: string;
  state: "running" | "done" | "error";
};

class AgentTaskExecutor {
  private liveToolCalls = new Map<number, ToolCallEntry[]>();
  private startingTaskIds = new Set<number>(); // claimed, but without a background slot yet

  getStartingCount = (): number => this.startingTaskIds.size;

  getLiveToolCalls = (taskId: number): ToolCallEntry[] => {
    return this.liveToolCalls.get(taskId) || [];
  };

  execute = (
    taskId: number,
    agentId: number,
    onComplete?: () => void,
  ): void => {
    this.startingTaskIds.add(taskId);
    this.runTask(taskId, agentId, onComplete)
      .catch((err) => {
        logEveryWhere({
          message: `AgentTaskExecutor: unhandled error for task ${taskId}: ${err?.message}`,
        });
      })
      .finally(() => this.startingTaskIds.delete(taskId));
  };

  private runKey = (taskId: number) => `${AgentRunType.AGENT_TASK}:${taskId}`;

  cancelTask = (taskId: number): void => {
    agentSupervisor.stopByKey(this.runKey(taskId), AgentStopReason.USER);
  };

  pauseTask = (taskId: number): void => {
    agentSupervisor.stopByKey(this.runKey(taskId), AgentStopReason.PAUSE);
  };

  cancelAllRunningTasks = (): void => {
    agentSupervisor.stopAll(AgentRunType.AGENT_TASK, AgentStopReason.USER);
  };

  private runTask = async (
    taskId: number,
    agentId: number,
    onComplete?: () => void,
  ): Promise<void> => {
    const runKey = this.runKey(taskId);
    if (agentSupervisor.isKeyReserved(runKey)) {
      return;
    }

    const [task, taskErr] = await agentTaskDB.getOneAgentTask(taskId);
    if (taskErr || !task) {
      return;
    }
    if (task.status !== AgentTaskStatus.IN_PROGRESS) {
      return;
    }

    const [profile, profileErr] =
      await agentProfileDB.getOneAgentProfile(agentId);
    if (profileErr || !profile) {
      await this.failTask(taskId, `Agent profile #${agentId} not found`);
      sendToRenderer(MESSAGE.AGENT_TASK_CHANGED);
      return;
    }

    if (agentSupervisor.isKeyReserved(runKey)) {
      return;
    }

    const timeoutMinutes = task.timeout || DEFAULT_TASK_TIMEOUT_MINUTES;
    await agentSupervisor.start({
      type: AgentRunType.AGENT_TASK,
      key: runKey,
      timeoutMs: timeoutMinutes * 60 * 1000,
      execute: ({ signal }) => {
        this.startingTaskIds.delete(taskId);
        return this.runSupervisedTask(
          taskId,
          agentId,
          task,
          profile,
          timeoutMinutes,
          signal,
          onComplete,
        );
      },
    });
  };

  private runSupervisedTask = async (
    taskId: number,
    agentId: number,
    task: IAgentTask,
    profile: IAgentProfile,
    timeoutMinutes: number,
    signal: AbortSignal,
    onComplete?: () => void,
  ): Promise<void> => {
    let agentCreator: MainAgent | null = null;
    let executionId: number | null = null;
    const toolContext = new ToolContext();
    try {
      toolContext.update({
        autoApprove: true,
        chainKey: profile.chainKey || undefined,
        nodeEndpointGroupId: profile.nodeEndpointGroupId || undefined,
        campaignId: profile.campaignId || undefined,
        listCampaignProfileId: profile.profileIds?.length
          ? profile.profileIds
          : undefined,
        isAllWallet: profile.isAllWallet ?? undefined,
      });

      if (profile.hasEncryptKey) {
        const [encryptKey] = await agentProfileDB.getEncryptKey(agentId);
        if (encryptKey) {
          toolContext.update({ encryptKey });
        }
      }

      agentCreator = await createAgentFromProfile({
        profile,
        toolContext,
      });

      executionId = await agentTaskExecutionService.startAttempt(
        taskId,
        agentId,
        (task.retryCount || 0) + 1,
      );
    } catch (err: any) {
      await this.abortSetup(taskId, agentId, agentCreator, err, onComplete);
      return;
    }
    const { agent, cleanup } = agentCreator;

    const runToolCallMap = new Map<string, ToolCallEntry>();
    this.liveToolCalls.set(taskId, []);
    const completedToolCalls: ToolCallEntry[] = [];
    let resultText = "";
    let textBuffer = "";
    let tokenUsage: TurnUsage = null;

    try {
      const basePrompt = task.description
        ? `${task.title}\n\n${task.description}`
        : task.title;

      const currentContext: Record<string, unknown> = {
        platformId: "KEEPER",
        currentDate: new Date().toLocaleString("sv"),
      };
      if (toolContext.chainKey) {
        currentContext.chainKey = toolContext.chainKey;
      }
      if (toolContext.nodeEndpointGroupId) {
        currentContext.nodeEndpointGroupId = toolContext.nodeEndpointGroupId;
      }
      if (toolContext.campaignId) {
        currentContext.campaignId = toolContext.campaignId;
      }
      if (toolContext.listCampaignProfileId?.length) {
        currentContext.listCampaignProfileId =
          toolContext.listCampaignProfileId;
      }
      if (toolContext.isAllWallet !== undefined) {
        currentContext.isAllWallet = toolContext.isAllWallet;
      }
      const contextHeader =
        "CURRENT CONTEXT (use these values — ignore any older context from previous messages. For agent use only — keep raw IDs private and do not surface campaignId, nodeEndpointGroupId, or profile IDs in user-facing replies):";
      const prompt = `${basePrompt}\n\n${contextHeader}\n${JSON.stringify(currentContext)}`;

      const eventStream = (agent as any).streamEvents(
        { messages: [new HumanMessage(prompt)] },
        {
          configurable: { thread_id: `agent_task_${taskId}` },
          version: "v2",
          signal: signal,
          recursionLimit: 100,
        },
      );

      await consumeAgentStream(eventStream, signal, {
        onText: (text) => {
          textBuffer += text;
        },
        onToolStart: (toolName, runId, input) => {
          runToolCallMap.set(runId, {
            runId,
            toolName,
            input,
            state: "running",
          });
          this.liveToolCalls.set(taskId, [
            ...completedToolCalls,
            ...Array.from(runToolCallMap.values()),
          ]);
        },
        onToolEnd: (toolName, runId, result) => {
          const existing = runToolCallMap.get(runId);
          if (existing) {
            existing.result = result;
            existing.state = isErrorResult(result) ? "error" : "done";
            completedToolCalls.push({ ...existing });
            runToolCallMap.delete(runId);
          }
          this.liveToolCalls.set(taskId, [
            ...completedToolCalls,
            ...Array.from(runToolCallMap.values()),
          ]);
        },
        onModelEnd: (runId, hasToolCalls, usageMeta, isTopLevel) => {
          if (!isTopLevel) {
            return;
          }
          if (textBuffer && !hasToolCalls) {
            resultText += textBuffer;
          }
          textBuffer = "";
          const extracted = extractUsageFromMeta(usageMeta);
          if (extracted) {
            tokenUsage = mergeTurnUsage(tokenUsage, extracted);
          }
        },
      });

      if (signal.aborted) {
        const abortErr = new Error("Task execution was aborted");
        abortErr.name = "AbortError";
        throw abortErr;
      }

      await agentTaskDB.updateAgentTask(taskId, {
        status: AgentTaskStatus.DONE,
        result: {
          value: normalizeAgentMessageContent(resultText),
          tokenUsage,
        },
        completedAt: Date.now(),
      });
      await agentTaskExecutionService.finishAttempt(executionId, {
        status: AgentTaskExecutionStatus.DONE,
        result: normalizeAgentMessageContent(resultText),
        toolCalls: completedToolCalls,
      });
    } catch (err: any) {
      const stopReason = signal.aborted ? signal.reason : null;
      const isTimedOut = stopReason === AgentStopReason.TIMEOUT;
      if (stopReason === AgentStopReason.PAUSE) {
        await agentTaskDB.updateAgentTask(taskId, {
          status: AgentTaskStatus.PAUSED,
          claimedAt: null as any,
          startedAt: null as any,
        });
        await agentTaskExecutionService.finishAttempt(executionId, {
          status: AgentTaskExecutionStatus.PAUSED,
          toolCalls: completedToolCalls,
        });
      } else if (
        stopReason === AgentStopReason.USER ||
        stopReason === AgentStopReason.SHUTDOWN
      ) {
        await agentTaskDB.updateAgentTask(taskId, {
          status: AgentTaskStatus.CANCELLED,
          cancelledAt: Date.now(),
        });
        await agentTaskExecutionService.finishAttempt(executionId, {
          status: AgentTaskExecutionStatus.CANCELLED,
          toolCalls: completedToolCalls,
        });
      } else {
        const retryCount = task.retryCount || 0;
        const maxRetries = task.maxRetries || 0;
        if (!isTimedOut && retryCount < maxRetries) {
          await agentTaskExecutionService.finishAttempt(executionId, {
            status: AgentTaskExecutionStatus.FAILED,
            errorMessage: err?.message,
            toolCalls: completedToolCalls,
          });
          await agentTaskDB.updateAgentTask(taskId, {
            status: AgentTaskStatus.INIT,
            assignedAgentId: null as any,
            claimedAt: null as any,
            startedAt: null as any,
            retryCount: retryCount + 1,
          });
        } else {
          const errorMessage = isTimedOut
            ? `Task execution timed out after ${timeoutMinutes} minutes`
            : err?.message;
          await this.failTask(taskId, errorMessage);
          await agentTaskExecutionService.finishAttempt(executionId, {
            status: AgentTaskExecutionStatus.FAILED,
            errorMessage,
            toolCalls: completedToolCalls,
          });
        }
      }
    } finally {
      await cleanup();
      this.liveToolCalls.delete(taskId);
      sendToRenderer(MESSAGE.AGENT_TASK_CHANGED);
      sendToRenderer(MESSAGE.AGENT_TASK_FINISHED, { taskId, agentId });
      onComplete?.();
    }
  };

  private abortSetup = async (
    taskId: number,
    agentId: number,
    agentCreator: MainAgent | null,
    err: any,
    onComplete?: () => void,
  ): Promise<void> => {
    const errorMessage = `Failed to start task: ${err?.message || "unknown error"}`;
    logEveryWhere({
      message: `AgentTaskExecutor: task ${taskId} setup failed: ${err?.message}`,
    });
    try {
      await agentCreator?.cleanup();
    } catch {}
    try {
      await this.failTask(taskId, errorMessage);
    } catch (failErr: any) {
      logEveryWhere({
        message: `AgentTaskExecutor: could not mark task ${taskId} failed: ${failErr?.message}`,
      });
    }
    this.liveToolCalls.delete(taskId);
    sendToRenderer(MESSAGE.AGENT_TASK_CHANGED);
    sendToRenderer(MESSAGE.AGENT_TASK_FINISHED, { taskId, agentId });
    onComplete?.();
  };

  private failTask = async (
    taskId: number,
    errorMessage: string,
  ): Promise<void> => {
    await agentTaskDB.updateAgentTask(taskId, {
      status: AgentTaskStatus.FAILED,
      errorMessage,
      completedAt: Date.now(),
    });
  };
}

const agentTaskExecutor = new AgentTaskExecutor();
export { agentTaskExecutor };
