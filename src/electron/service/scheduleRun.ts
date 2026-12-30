import { pipelineExecutionDB } from "@/electron/database/pipelineExecution";
import {
  AgentScheduleStatus,
  IPipelineExecution,
  IScheduleRun,
} from "@/electron/type";

// the next step of a schedule starts right after the step before it
const MAX_STEP_GAP_MS = 60_000;

// the first status found in the steps is the status of the whole run
const LIST_STATUS_BY_PRIORITY = [
  AgentScheduleStatus.RUNNING,
  AgentScheduleStatus.ERROR,
  AgentScheduleStatus.INTERRUPTED,
  AgentScheduleStatus.SUCCESS,
  AgentScheduleStatus.SKIPPED,
];

const isNextStep = (
  listStepRun: IPipelineExecution[],
  execution: IPipelineExecution,
): boolean => {
  const lastStepRun = listStepRun[listStepRun.length - 1];
  if (!lastStepRun?.finishedAt || !execution.scheduleStepId) {
    return false;
  }
  const isSameStep = listStepRun.some(
    (stepRun) => stepRun.scheduleStepId === execution.scheduleStepId,
  );
  const gap = (execution.startedAt || 0) - lastStepRun.finishedAt;
  return !isSameStep && gap <= MAX_STEP_GAP_MS;
};

const mergeStepRun = (listStepRun: IPipelineExecution[]): IScheduleRun => {
  const [firstStepRun] = listStepRun;
  const lastStepRun = listStepRun[listStepRun.length - 1];
  const status = LIST_STATUS_BY_PRIORITY.find((priorityStatus) =>
    listStepRun.some((stepRun) => stepRun.status === priorityStatus),
  );
  const mainStepRun = listStepRun.find((stepRun) => stepRun.status === status);

  return {
    scheduleId: firstStepRun.scheduleId!,
    status: status || AgentScheduleStatus.SUCCESS,
    startedAt: firstStepRun.startedAt!,
    finishedAt: lastStepRun.finishedAt,
    errorMessage: mainStepRun?.errorMessage || mainStepRun?.skipReason,
  };
};

/**
 * All runs of schedules between two times. The history has one row per step,
 * so the steps that ran together are merged into one run.
 * Example: a schedule with 3 steps that ran yesterday => 1 run
 */
export const getListScheduleRun = async (
  startTime: number,
  endTime: number,
): Promise<[IScheduleRun[], Error | null]> => {
  const [listExecution, err] = await pipelineExecutionDB.getListOfSchedule(
    startTime,
    endTime,
  );
  const listGroup: IPipelineExecution[][] = [];
  const mapLastGroup = new Map<number, IPipelineExecution[]>();

  for (const execution of listExecution) {
    // the whole schedule was skipped, e.g. it was still running
    if (!execution.scheduleStepId) {
      listGroup.push([execution]);
      continue;
    }

    const lastGroup = mapLastGroup.get(execution.scheduleId!);
    if (lastGroup && isNextStep(lastGroup, execution)) {
      lastGroup.push(execution);
      continue;
    }
    const newGroup = [execution];
    listGroup.push(newGroup);
    mapLastGroup.set(execution.scheduleId!, newGroup);
  }

  return [listGroup.map(mergeStepRun), err];
};
