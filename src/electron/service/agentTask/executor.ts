import { HumanMessage } from "@langchain/core/messages";
import {
  AgentTaskAction,
  AgentTaskStatus,
  AgentTaskExecutionStatus,
  AgentRunType,
  AgentStopReason,
} from "@/electron/type";
import type { IAgentTask, IAgentProfile } from "@/electron/type";
import { agentTaskDB } from "@/electron/database/agentTask";
import { agentProfileDB } from "@/electron/database/agentProfile";
import { agentTaskExecutionService } from "./executionService";
import { MONEY_SENT_MESSAGE } from "./rule";
import { agentTaskService, getTaskRunKey } from "./service";
import {
  buildTaskPrompt,
  TaskRunRecorder,
  type ToolCallEntry,
} from "./taskRun";
import { logEveryWhere } from "@/electron/service/util";
import { agentSupervisor } from "@/electron/service/agentSupervisor";
import { sendToRenderer } from "@/electron/main";
import { MESSAGE } from "@/electron/constant";
import {
  createAgentFromProfile,
  ToolContext,
  type MainAgent,
} from "@/electron/agentCore";
import { consumeAgentStream } from "@/electron/agentCore/utils";
import { masterPasswordManager } from "@/electron/service/masterPassword";
import { preferenceService } from "@/electron/service/preference";
import {
  createChildController,
  runInNode,
  type INodeContext,
} from "@/electron/simulator/nodeContext";
import {
  canSendAgain,
  isTransactionMaybeSent,
  isMoneySent,
  type ITransactionResult,
} from "@/electron/simulator/category/onchain/transaction/service";
import { DEFAULT_TASK_TIMEOUT_MINUTES } from "@/config/agentTask";

type IPreparedAgent = {
  agentCreator: MainAgent;
  toolContext: ToolContext;
  executionId: number | null; // this try in the history of the task
};

// what the save functions need when a try ends
type ITaskRun = {
  taskId: number;
  executionId: number | null;
  recorder: TaskRunRecorder;
};

const getTimeoutMinutes = (task: IAgentTask): number =>
  task.timeout || DEFAULT_TASK_TIMEOUT_MINUTES;

// Tells the user which transactions this try sent, so they check them before a retry
const getSentMessage = (listTransaction: ITransactionResult[]): string => {
  const listHash = listTransaction
    .filter(
      (transaction) =>
        isMoneySent(transaction) || isTransactionMaybeSent(transaction),
    )
    .map(({ hash }) => hash);
  return `${MONEY_SENT_MESSAGE}, check it before you retry: ${listHash.join(", ")}`;
};

class AgentTaskExecutor {
  private mapRecorder = new Map<number, TaskRunRecorder>(); // only the tasks that run now
  private mapWorkingAgent = new Map<number, number>(); // task id -> agent id
  private startingTaskIds = new Set<number>(); // without a background slot yet

  getStartingCount = (): number => this.startingTaskIds.size;

  // true until the agent of the task has fully ended, even after a stop
  isBusy = (taskId: number): boolean => this.mapWorkingAgent.has(taskId);

  // an agent that is still stopping also counts
  countTaskOfAgent = (agentId: number): number =>
    Array.from(this.mapWorkingAgent.values()).filter((id) => id === agentId)
      .length;

  getLiveToolCalls = (taskId: number): ToolCallEntry[] => {
    return this.mapRecorder.get(taskId)?.getListToolCall() || [];
  };

  execute = (task: IAgentTask, agentId: number, onEnd: () => void): void => {
    const taskId = task.id!;
    this.mapWorkingAgent.set(taskId, agentId);
    this.startingTaskIds.add(taskId);
    let isStarted = true;
    this.runTask(task, agentId)
      .then((result) => {
        isStarted = result;
      })
      .catch((err) => {
        logEveryWhere({
          message: `AgentTaskExecutor: unhandled error for task ${taskId}: ${err?.message}`,
        });
      })
      .finally(() => {
        this.mapWorkingAgent.delete(taskId);
        this.startingTaskIds.delete(taskId);
        if (isStarted) {
          onEnd();
        }
      });
  };

  // No agent starts when the switch on the Agent Task page is off, or before the
  // user unlocks the app: API keys and wallet keys can't be read without the password
  isStartBlocked = async (): Promise<boolean> => {
    if (!masterPasswordManager.isMasterPasswordSet()) {
      return true;
    }
    const [preference, err] = await preferenceService.getOnePreference();
    return Boolean(err || preference?.isStopAllAgentTask);
  };

  private runTask = async (
    waitingTask: IAgentTask,
    agentId: number,
  ): Promise<boolean> => {
    const taskId = waitingTask.id!;
    // refused when the user chose another agent in the meantime
    const [task] = await agentTaskService.send(taskId, AgentTaskAction.START, {
      data: { assignedAgentId: agentId },
      match: { assignedAgentId: waitingTask.assignedAgentId || null },
    });
    if (!task) {
      return false;
    }
    sendToRenderer(MESSAGE.AGENT_TASK_ASSIGNED, { taskId, agentId });

    const [profile] = await agentProfileDB.getOneAgentProfile(agentId);
    if (!profile) {
      await agentTaskService.send(taskId, AgentTaskAction.AGENT_FAILED, {
        errorMessage: `Agent profile #${agentId} not found`,
      });
      return true;
    }

    // the user turned the switch off or locked the app a moment ago
    const isStartBlocked = await this.isStartBlocked();
    if (isStartBlocked) {
      await agentTaskService.send(taskId, AgentTaskAction.RELEASE);
      return true;
    }

    // Read the status last. A task that was cancelled before this line does not start,
    // after this line the run is known to agentSupervisor and can be stopped
    const [currentTask] = await agentTaskDB.getOneAgentTask(taskId);
    if (currentTask?.status !== AgentTaskStatus.IN_PROGRESS) {
      return true;
    }
    await agentSupervisor.start({
      type: AgentRunType.AGENT_TASK,
      key: getTaskRunKey(taskId),
      timeoutMs: getTimeoutMinutes(task) * 60 * 1000,
      execute: ({ signal }) => {
        this.startingTaskIds.delete(taskId);
        return this.runAgent(task, profile, signal);
      },
    });
    return true;
  };

  private runAgent = async (
    task: IAgentTask,
    profile: IAgentProfile,
    signal: AbortSignal,
  ): Promise<void> => {
    const taskId = task.id!;
    const agentId = profile.id!;
    const preparedAgent = await this.prepareAgent(task, profile);
    if (!preparedAgent) {
      return;
    }

    const { agentCreator, toolContext, executionId } = preparedAgent;
    const recorder = new TaskRunRecorder();
    this.mapRecorder.set(taskId, recorder);
    const run: ITaskRun = { taskId, executionId, recorder };
    // The tools of the agent add every transaction they send to listTransaction.
    // When this try is over, also by Pause, Cancel or a timeout, they can send nothing any more
    const { controller, removeListener } = createChildController(signal);
    const nodeContext: INodeContext = {
      signal: controller.signal,
      listTransaction: [],
      logInfo: {},
      mapSecret: new Map(),
    };

    try {
      const prompt = buildTaskPrompt(task, toolContext);
      const eventStream = runInNode(nodeContext, () =>
        (agentCreator.agent as any).streamEvents(
          { messages: [new HumanMessage(prompt)] },
          {
            configurable: { thread_id: `agent_task_${taskId}` },
            version: "v2",
            signal,
            recursionLimit: 100,
          },
        ),
      );
      await runInNode(nodeContext, () =>
        consumeAgentStream(eventStream, signal, recorder.callbacks),
      );
      if (signal.aborted) {
        const abortErr = new Error("Task execution was aborted");
        abortErr.name = "AbortError";
        throw abortErr;
      }
      await this.saveDone(run);
    } catch (err: any) {
      controller.abort(err); // another tool can still work, for example a second swap
      const stopReason = signal.aborted ? signal.reason : null;
      const isTimedOut = stopReason === AgentStopReason.TIMEOUT;
      const { listTransaction } = nodeContext;
      if (stopReason && !isTimedOut) {
        await this.saveStopped(run, stopReason, listTransaction);
        return;
      }

      const errorMessage = isTimedOut
        ? `Task execution timed out after ${getTimeoutMinutes(task)} minutes`
        : err?.message;
      await this.saveFailed(run, errorMessage, !isTimedOut, listTransaction);
    } finally {
      removeListener();
      await agentCreator.cleanup();
      this.mapRecorder.delete(taskId);
      sendToRenderer(MESSAGE.AGENT_TASK_FINISHED, { taskId, agentId });
    }
  };

  // Gives the agent its chain, wallets and keys. Returns null when it can not start,
  // the task is already saved as failed then
  private prepareAgent = async (
    task: IAgentTask,
    profile: IAgentProfile,
  ): Promise<IPreparedAgent | null> => {
    const taskId = task.id!;
    const agentId = profile.id!;
    const toolContext = new ToolContext();
    let agentCreator: MainAgent | null = null;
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

      agentCreator = await createAgentFromProfile({ profile, toolContext });
      const executionId = await agentTaskExecutionService.startAttempt(
        taskId,
        agentId,
        (task.retryCount || 0) + 1,
      );
      return { agentCreator, toolContext, executionId };
    } catch (err: any) {
      await this.abortSetup(taskId, agentId, agentCreator, err);
      return null;
    }
  };

  private saveDone = async (run: ITaskRun): Promise<void> => {
    const { taskId, executionId, recorder } = run;
    const answer = recorder.getAnswer();
    await agentTaskService.send(taskId, AgentTaskAction.AGENT_DONE, {
      data: { result: { value: answer, tokenUsage: recorder.tokenUsage } },
    });
    await agentTaskExecutionService.finishAttempt(executionId, {
      status: AgentTaskExecutionStatus.DONE,
      result: answer,
      toolCalls: recorder.listFinishedToolCall,
    });
  };

  private saveStopped = async (
    run: ITaskRun,
    stopReason: AgentStopReason,
    listTransaction: ITransactionResult[],
  ): Promise<void> => {
    const errorMessage = canSendAgain(listTransaction)
      ? undefined
      : getSentMessage(listTransaction);
    if (errorMessage) {
      await this.warnMoneySent(run.taskId, errorMessage);
    }
    await agentTaskExecutionService.finishAttempt(run.executionId, {
      status:
        stopReason === AgentStopReason.PAUSE
          ? AgentTaskExecutionStatus.PAUSED
          : AgentTaskExecutionStatus.CANCELLED,
      errorMessage,
      toolCalls: run.recorder.listFinishedToolCall,
    });
  };

  private warnMoneySent = async (
    taskId: number,
    errorMessage: string,
  ): Promise<void> => {
    const [task] = await agentTaskDB.getOneAgentTask(taskId);
    if (task?.status === AgentTaskStatus.INIT) {
      await agentTaskService.send(taskId, AgentTaskAction.PAUSE);
    }
    await agentTaskService.edit(taskId, { errorMessage });
  };

  private saveFailed = async (
    run: ITaskRun,
    reason: string,
    canRetry: boolean,
    listTransaction: ITransactionResult[],
  ): Promise<void> => {
    // a new try starts from zero, so it would send the money again
    const isMoneySafe = canSendAgain(listTransaction);
    const errorMessage = isMoneySafe
      ? reason
      : `${getSentMessage(listTransaction)}\n\n${reason}`;
    await agentTaskService.send(run.taskId, AgentTaskAction.AGENT_FAILED, {
      errorMessage,
      canRetry: isMoneySafe && canRetry,
    });
    await agentTaskExecutionService.finishAttempt(run.executionId, {
      status: AgentTaskExecutionStatus.FAILED,
      errorMessage,
      toolCalls: run.recorder.listFinishedToolCall,
    });
  };

  private abortSetup = async (
    taskId: number,
    agentId: number,
    agentCreator: MainAgent | null,
    err: any,
  ): Promise<void> => {
    const errorMessage = `Failed to start task: ${err?.message || "unknown error"}`;
    logEveryWhere({
      message: `AgentTaskExecutor: task ${taskId} setup failed: ${err?.message}`,
    });
    try {
      await agentCreator?.cleanup();
    } catch {}
    await agentTaskService.send(taskId, AgentTaskAction.AGENT_FAILED, {
      errorMessage,
    });
    sendToRenderer(MESSAGE.AGENT_TASK_FINISHED, { taskId, agentId });
  };
}

const agentTaskExecutor = new AgentTaskExecutor();
export { agentTaskExecutor };
