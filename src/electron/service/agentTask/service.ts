// The only door to change an agent task. The board, the AI tools, the timer and the agents
// send an action, for example send(5, PAUSE). It always does the same steps:
// check the data -> ask the rules -> save -> stop the agent, start the next task, update the screen
import _ from "lodash";
import {
  AgentRunType,
  AgentStopReason,
  AgentTaskAction,
  AgentTaskStatus,
  type IAgentTask,
  type IAgentTaskChange,
  type IAgentTaskFilter,
} from "@/electron/type";
import { MESSAGE } from "@/electron/constant";
import { sendToRenderer } from "@/electron/main";
import { agentTaskDB } from "@/electron/database/agentTask";
import { agentProfileDB } from "@/electron/database/agentProfile";
import { agentSupervisor } from "@/electron/service/agentSupervisor";
import {
  getNextTaskStep,
  LIST_AGENT_ACTION,
  type IAgentTaskActionInput,
} from "./rule";

const MAX_SAVE_TRY = 3;

type ISendInput = IAgentTaskActionInput & {
  match?: IAgentTaskChange; // refused when the task has other values now
};

export const getTaskRunKey = (taskId: number): string =>
  `${AgentRunType.AGENT_TASK}:${taskId}`;

const toLabel = (text: string): string => text.toLowerCase().replace(/_/g, " ");

export const getRefusedMessage = (task: IAgentTask, action: string): string =>
  `Task "${task.title}" is ${toLabel(task.status || "")} now, "${toLabel(action)}" is not allowed`;

const getTask = async (
  id: number,
): Promise<[IAgentTask | null, Error | null]> => {
  const [task, err] = await agentTaskDB.getOneAgentTask(id);
  if (err || !task) {
    return [null, err || new Error("Task not found")];
  }
  return [task, null];
};

// Only new values are checked. For example, the title of a task with an old due date can change
const checkTaskData = async (
  data: IAgentTaskChange,
  oldTask?: IAgentTask,
): Promise<Error | null> => {
  if (data.title !== undefined && !data.title?.trim()) {
    return new Error("Task title is empty");
  }
  const isNewDueAt = data.dueAt !== oldTask?.dueAt;
  if (data.dueAt && isNewDueAt && data.dueAt < Date.now()) {
    return new Error("Due date has already passed");
  }
  if (
    data.assignedAgentId &&
    data.assignedAgentId !== oldTask?.assignedAgentId
  ) {
    const [profile, err] = await agentProfileDB.getOneAgentProfile(
      data.assignedAgentId,
    );
    if (err || !profile) {
      return err || new Error(`Agent #${data.assignedAgentId} not found`);
    }
  }
  return null;
};

class AgentTaskService {
  private listQueuedListener: (() => void)[] = [];

  // called when a task waits for an agent
  onTaskQueued = (listener: () => void): void => {
    this.listQueuedListener.push(listener);
  };

  private updateScreen = (): void => {
    sendToRenderer(MESSAGE.AGENT_TASK_CHANGED);
  };

  // it looks for an agent for the waiting tasks
  private wakeDispatcher = (): void => {
    this.listQueuedListener.forEach((listener) => listener());
  };

  // @startDelayMs: how long the new card stays in "To do" before an agent can take it
  create = async (
    data: IAgentTaskChange,
    startDelayMs = 0,
  ): Promise<[IAgentTask | null, Error | null]> => {
    const dataErr = await checkTaskData({ ...data, title: data.title || "" });
    if (dataErr) {
      return [null, dataErr];
    }

    const [task, err] = await agentTaskDB.createAgentTask({
      status: AgentTaskStatus.INIT,
      retryCount: 0,
      ...data,
    });
    if (err || !task) {
      return [null, err];
    }
    this.updateScreen();
    setTimeout(this.wakeDispatcher, startDelayMs);
    return [task, null];
  };

  // the copy is paused, so the user can change it before an agent takes it
  duplicate = async (
    id: number,
  ): Promise<[IAgentTask | null, Error | null]> => {
    const [task, err] = await getTask(id);
    if (err || !task) {
      return [null, err];
    }
    const isDueDatePassed = Boolean(task.dueAt && task.dueAt < Date.now());
    return this.create({
      ..._.pick(task, [
        "title",
        "description",
        "priority",
        "timeout",
        "maxRetries",
        "metadata",
        "creatorType",
      ]),
      assignedAgentId: task.assignedAgent?.id, // empty when the agent was deleted
      dueAt: isDueDatePassed ? undefined : task.dueAt,
      status: AgentTaskStatus.PAUSED,
    });
  };

  // changes the fields of a task, never its status
  edit = async (
    id: number,
    data: IAgentTaskChange,
  ): Promise<[IAgentTask | null, Error | null]> => {
    const [task, err] = await getTask(id);
    if (err || !task) {
      return [null, err];
    }
    const dataErr = await checkTaskData(data, task);
    if (dataErr) {
      return [null, dataErr];
    }

    const isNewAgent =
      data.assignedAgentId !== undefined &&
      (data.assignedAgentId || null) !== (task.assignedAgentId || null);
    if (isNewAgent && task.status === AgentTaskStatus.IN_PROGRESS) {
      return [null, new Error("Pause the task before you change its agent")];
    }

    // an agent can take the task in this moment, then its agent must not change
    const [changedCount, saveErr] = await agentTaskDB.changeAgentTask(
      id,
      isNewAgent ? { status: task.status } : {},
      _.omit(data, ["id", "status"]),
    );
    if (saveErr) {
      return [null, saveErr];
    }
    if (changedCount === 0) {
      return [null, new Error("Task is changing, please try again")];
    }
    this.updateScreen();
    if (task.status === AgentTaskStatus.INIT) {
      this.wakeDispatcher();
    }
    return agentTaskDB.getOneAgentTask(id);
  };

  send = async (
    id: number,
    action: AgentTaskAction,
    input: ISendInput = {},
  ): Promise<[IAgentTask | null, Error | null]> => {
    const [status, err] = await this.applyAction(id, action, input);
    if (err) {
      return [null, err];
    }
    this.afterAction(action, [status]);
    return agentTaskDB.getOneAgentTask(id);
  };

  // returns how many tasks were changed
  sendMany = async (
    listId: number[],
    action: AgentTaskAction,
    input: ISendInput = {},
  ): Promise<number> => {
    const listStatus: (AgentTaskStatus | null)[] = [];
    for (const id of listId) {
      const [status, err] = await this.applyAction(id, action, input);
      if (!err) {
        listStatus.push(status);
      }
    }
    if (listStatus.length > 0) {
      this.afterAction(action, listStatus);
    }
    return listStatus.length;
  };

  private afterAction = (
    action: AgentTaskAction,
    listStatus: (AgentTaskStatus | null)[],
  ): void => {
    this.updateScreen();
    // while an agent ends, its task can not start again. The dispatcher looks again after that
    const isAgentAction = LIST_AGENT_ACTION.includes(action);
    if (!isAgentAction && listStatus.includes(AgentTaskStatus.INIT)) {
      this.wakeDispatcher();
    }
  };

  // returns the new status
  private applyAction = async (
    id: number,
    action: AgentTaskAction,
    input: ISendInput,
  ): Promise<[AgentTaskStatus | null, Error | null]> => {
    for (let saveTry = 0; saveTry < MAX_SAVE_TRY; saveTry++) {
      const [status, err] = await this.tryAction(id, action, input);
      if (status || err) {
        return [status, err];
      }
    }
    return [null, new Error("Task is changing, please try again")];
  };

  // Returns [null, null] when someone changed the task in this moment.
  // Then the rules must be asked again with its new status
  private tryAction = async (
    id: number,
    action: AgentTaskAction,
    input: ISendInput,
  ): Promise<[AgentTaskStatus | null, Error | null]> => {
    const { match = {}, ...ruleInput } = input;
    const isAgentAction = LIST_AGENT_ACTION.includes(action);
    const [task, err] = await getTask(id);
    if (err || !task) {
      return [null, err];
    }

    const change = getNextTaskStep(task, action, ruleInput);
    if (!change || !_.isMatch(task, match)) {
      return [null, new Error(getRefusedMessage(task, action))];
    }
    if (input.data && !isAgentAction) {
      const dataErr = await checkTaskData(input.data, task);
      if (dataErr) {
        return [null, dataErr];
      }
    }

    const [changedCount, saveErr] = await agentTaskDB.changeAgentTask(
      id,
      { ...match, status: task.status },
      change,
    );
    if (saveErr || changedCount === 0) {
      return [null, saveErr];
    }
    if (task.status === AgentTaskStatus.IN_PROGRESS && !isAgentAction) {
      this.stopAgent(id, change.status);
    }
    return [change.status || null, null];
  };

  // The new status is already saved. The agent needs a moment to end,
  // the dispatcher does not start the task again before that
  private stopAgent = (
    id: number,
    newStatus?: AgentTaskStatus | null,
  ): void => {
    const reason =
      newStatus === AgentTaskStatus.PAUSED
        ? AgentStopReason.PAUSE
        : AgentStopReason.USER;
    agentSupervisor.stopByKey(getTaskRunKey(id), reason);
  };

  remove = async (listId: number[]): Promise<[number | null, Error | null]> => {
    const [count, err] = await agentTaskDB.deleteAgentTask(listId);
    if (err) {
      return [null, err];
    }
    listId.forEach((id) => this.stopAgent(id));
    this.updateScreen();
    return [count, null];
  };

  removeAll = async (
    listStatus: AgentTaskStatus[],
    filter: IAgentTaskFilter,
  ): Promise<[number | null, Error | null]> => {
    const [listId, err] = await agentTaskDB.getListTaskId(listStatus, filter);
    if (err) {
      return [null, err];
    }
    return this.remove(listId);
  };

  // without the tasks that sent money, the user retries these one by one
  retryAllFailed = async (
    filter: IAgentTaskFilter,
  ): Promise<[number | null, Error | null]> => {
    const [listId, err] = await agentTaskDB.getListSafeRetryTaskId(filter);
    if (err) {
      return [null, err];
    }
    const count = await this.sendMany(listId, AgentTaskAction.RETRY);
    return [count, null];
  };

  // The switch was turned off, or the app was closed while agents were working.
  // They may have sent money already, so the tasks wait until the user presses play
  interruptAll = async (): Promise<void> => {
    const [listId] = await agentTaskDB.getListTaskId([
      AgentTaskStatus.IN_PROGRESS,
    ]);
    await this.sendMany(listId, AgentTaskAction.INTERRUPT);
  };

  // these agents will be deleted
  leaveAgents = async (listAgentId: number[]): Promise<void> => {
    for (const agentId of listAgentId) {
      await this.leaveAgent(agentId);
    }
    this.updateScreen();
  };

  private leaveAgent = async (assignedAgentId: number): Promise<void> => {
    // the running tasks: stop the agent
    const [listRunningId] = await agentTaskDB.getListTaskId(
      [AgentTaskStatus.IN_PROGRESS],
      { assignedAgentId },
    );
    await this.sendMany(listRunningId, AgentTaskAction.INTERRUPT, {
      data: { assignedAgentId: null },
    });

    // the waiting tasks, and those the user can play or retry: another agent can take them
    const [listOtherId] = await agentTaskDB.getListTaskId(
      [
        AgentTaskStatus.INIT,
        AgentTaskStatus.PAUSED,
        AgentTaskStatus.FAILED,
        AgentTaskStatus.CANCELLED,
        AgentTaskStatus.EXPIRED,
      ],
      { assignedAgentId },
    );
    await agentTaskDB.changeAgentTask(
      listOtherId,
      { assignedAgentId },
      { assignedAgentId: null },
    );
  };
}

export const agentTaskService = new AgentTaskService();
