// Gives the waiting tasks to agents, in the order of their priority
import _ from "lodash";
import {
  AgentTaskAction,
  AgentTaskStatus,
  type IAgentTask,
} from "@/electron/type";
import { agentTaskDB } from "@/electron/database/agentTask";
import { agentProfileDB } from "@/electron/database/agentProfile";
import { logEveryWhere } from "@/electron/service/util";
import { agentTaskExecutor } from "./executor";
import { agentTaskService } from "./service";
import { agentSupervisor } from "@/electron/service/agentSupervisor";
import { agentMatcher, type IMatchContext } from "./matcher";

const CHECK_INTERVAL_MS = 60 * 1000;
const DEFAULT_MAX_CONCURRENT_TASKS = 3; // same as in the form of an agent

class TaskDispatcher {
  private checkIntervalId: ReturnType<typeof setInterval> | null = null;
  private isDispatching = false;
  private pendingDispatch = false;
  private isWaitingForSlot = false; // tasks wait because "Max background agents" is reached

  constructor() {
    agentTaskService.onTaskQueued(() => this.dispatch());
    agentSupervisor.onBackgroundSlotChanged(() => {
      if (this.isWaitingForSlot && this.hasFreeSlot()) {
        this.isWaitingForSlot = false;
        this.dispatch();
      }
    });
  }

  start = async (): Promise<void> => {
    if (this.checkIntervalId) {
      return;
    }
    this.checkIntervalId = setInterval(this.checkTasks, CHECK_INTERVAL_MS);
    await agentTaskService.interruptAll(); // the app was closed while they were running
    await this.dispatch();
  };

  dispatch = async (): Promise<void> => {
    if (this.isDispatching) {
      this.pendingDispatch = true;
      return;
    }
    this.isDispatching = true;

    try {
      await this.runDispatch();
    } catch (err: any) {
      logEveryWhere({
        message: `TaskDispatcher.dispatch() error: ${err?.message}`,
      });
    } finally {
      this.isDispatching = false;
      if (this.pendingDispatch) {
        this.pendingDispatch = false;
        setImmediate(() => this.dispatch());
      }
    }
  };

  private runDispatch = async (): Promise<void> => {
    const [listTask] = await agentTaskDB.getTasksByStatus(AgentTaskStatus.INIT);
    agentMatcher.keepAnswers(_.map(listTask, "id"));
    let matchContext: IMatchContext | null | undefined;

    for (const task of listTask || []) {
      const isStartBlocked = await agentTaskExecutor.isStartBlocked();
      if (isStartBlocked) {
        return;
      }
      // the agent of the last try is still stopping: the task starts when it has ended
      if (agentTaskExecutor.isBusy(task.id!)) {
        continue;
      }
      // past its due date, "checkTasks" marks it as expired
      if (task.dueAt && task.dueAt < Date.now()) {
        continue;
      }
      if (!this.hasFreeSlot()) {
        this.isWaitingForSlot = true;
        return;
      }

      if (!task.assignedAgentId && matchContext === undefined) {
        matchContext = await agentMatcher.buildContext();
      }
      const agentId = this.getAgentId(task, matchContext);
      const canStart = await this.canAgentStart(agentId);
      if (agentId && canStart) {
        agentTaskExecutor.execute(task, agentId, this.dispatch);
      }
    }
  };

  // Nothing back while the AI chooses. The other tasks don't wait for it,
  // "dispatch" runs again when the answer is there
  private getAgentId = (
    task: IAgentTask,
    matchContext?: IMatchContext | null,
  ): number | null => {
    if (task.assignedAgentId) {
      return task.assignedAgentId;
    }
    return matchContext
      ? agentMatcher.getAgentId(task, matchContext, this.dispatch)
      : null;
  };

  private canAgentStart = async (agentId: number | null): Promise<boolean> => {
    if (!agentId) {
      return false;
    }
    const [agent] = await agentProfileDB.getOneAgentProfile(agentId);
    const maxTask = agent?.maxConcurrentTasks || DEFAULT_MAX_CONCURRENT_TASKS;
    if (agentTaskExecutor.countTaskOfAgent(agentId) >= maxTask) {
      return false;
    }
    if (!this.hasFreeSlot()) {
      this.isWaitingForSlot = true;
      return false;
    }
    return true;
  };

  private hasFreeSlot = (): boolean =>
    agentSupervisor.hasFreeBackgroundSlot(agentTaskExecutor.getStartingCount());

  private checkTasks = async (): Promise<void> => {
    const [listOverdueId] = await agentTaskDB.getListOverdueTaskId(Date.now());
    await agentTaskService.sendMany(listOverdueId, AgentTaskAction.EXPIRE);

    // "In progress", but no agent works on it. For example, the last status could not be saved
    const [listRunningId] = await agentTaskDB.getListTaskId([
      AgentTaskStatus.IN_PROGRESS,
    ]);
    const listLostId = listRunningId.filter(
      (id) => !agentTaskExecutor.isBusy(id),
    );
    await agentTaskService.sendMany(listLostId, AgentTaskAction.INTERRUPT);

    // a new agent or a new API key can fit a task that waits since long ago
    await this.dispatch();
  };
}

const agentTaskDispatcher = new TaskDispatcher();
export { agentTaskDispatcher };
