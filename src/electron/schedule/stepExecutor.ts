import _ from "lodash";
import {
  AgentScheduleStatus,
  PipelineOnStepFailure,
  StepConditionType,
  StepType,
  type IHandoffSession,
  type IPipelineExecutionStep,
  type IPipelineStep,
  type IWorkflowOutputs,
} from "@/electron/type";
import { workflowOutputStore } from "@/electron/simulator/workflow/output";

export interface IStepRunResult {
  status: AgentScheduleStatus;
  step?: IPipelineExecutionStep | null;
  result?: string;
  outputs?: IWorkflowOutputs | null;
}

export interface IStepRunContext {
  session?: IHandoffSession;
  // true when this job must keep its profiles + browsers alive for the next job
  handoffToNext: boolean;
  // true when the previous job handed its profiles over to this one
  isAfterHandoff: boolean;
  previousResult: IStepRunResult | null;
}

export interface IRunScheduleStepsOption {
  outputScopeId: number;
  jobs: IPipelineStep[];
  session: IHandoffSession;
  runWorkflowStep: (
    job: IPipelineStep,
    context: IStepRunContext,
  ) => Promise<IStepRunResult>;
  runAgentStep: (
    job: IPipelineStep,
    context: IStepRunContext,
  ) => Promise<IStepRunResult>;
  // called when a workflow job was not run because its condition said skip
  onStepSkipped?: (job: IPipelineStep) => Promise<void>;
  // checked before each step starts — true halts the walk without running it (Stop pipeline)
  shouldCancel?: () => boolean;
  // reported before each step runs, for live progress — not called for cancelled/skipped steps
  onStepStart?: (
    job: IPipelineStep,
    stepIndex: number,
    totalSteps: number,
  ) => void;
}

const sortStepsByOrder = (listStep: IPipelineStep[]): IPipelineStep[] => {
  return _.orderBy(listStep || [], ["order"], ["asc"]);
};

const isUnsuccessfulStatus = (status?: AgentScheduleStatus): boolean => {
  return (
    status === AgentScheduleStatus.ERROR ||
    status === AgentScheduleStatus.SKIPPED
  );
};

const shouldSkipByCondition = (
  job: IPipelineStep,
  previousResult: IStepRunResult | null,
): boolean => {
  if (job.conditionType !== StepConditionType.SKIP_IF_PREV_FAILED) {
    return false;
  }
  if (!previousResult) {
    return false;
  }
  return isUnsuccessfulStatus(previousResult.status);
};

const runJobs = async (option: IRunScheduleStepsOption) => {
  workflowOutputStore.startScope(option.outputScopeId);
  try {
    await runJobsInOrder(option);
  } finally {
    workflowOutputStore.endScope(option.outputScopeId);
  }
};

const runJobsInOrder = async (option: IRunScheduleStepsOption) => {
  const { jobs, session } = option;
  const orderedSteps = sortStepsByOrder(jobs);

  let previousResult: IStepRunResult | null = null;
  let previousHandoffToNext = false; // did the previous job hand off its session?

  for (let jobIndex = 0; jobIndex < orderedSteps.length; jobIndex++) {
    if (option.shouldCancel?.()) {
      break;
    }

    const job = orderedSteps[jobIndex];
    const isLastStep = jobIndex === orderedSteps.length - 1;
    const currentHandoffToNext = !isLastStep && Boolean(job.handoffToNext);

    if (
      job.type === StepType.WORKFLOW &&
      shouldSkipByCondition(job, previousResult)
    ) {
      if (option.onStepSkipped) {
        await option.onStepSkipped(job);
      }
      // a skipped job counts as unsuccessful, so a chain of dependent jobs is skipped together
      previousResult = { status: AgentScheduleStatus.SKIPPED };
      previousHandoffToNext = false;
      continue;
    }

    option.onStepStart?.(job, jobIndex, orderedSteps.length);

    const context: IStepRunContext = {
      session:
        previousHandoffToNext || currentHandoffToNext ? session : undefined,
      handoffToNext: currentHandoffToNext,
      isAfterHandoff: previousHandoffToNext,
      previousResult,
    };

    let result: IStepRunResult;
    if (job.type === StepType.WORKFLOW) {
      result = await option.runWorkflowStep(job, context);
    } else {
      result = await option.runAgentStep(job, context);
    }

    // profiles this job handed off become available to the next job only now
    session.commitHandoff();
    previousResult = result;
    previousHandoffToNext = currentHandoffToNext;
    if (
      job.type === StepType.WORKFLOW &&
      !isUnsuccessfulStatus(result.status)
    ) {
      workflowOutputStore.addJobOutputs(option.outputScopeId, result.outputs);
    }
    if (isUnsuccessfulStatus(result.status)) {
      if (job.onStepFailure !== PipelineOnStepFailure.CONTINUE) {
        break;
      }
      continue;
    }
  }
};

export {
  runJobs,
  sortStepsByOrder,
  isUnsuccessfulStatus,
  shouldSkipByCondition,
};
