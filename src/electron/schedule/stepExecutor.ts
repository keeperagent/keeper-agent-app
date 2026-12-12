import _ from "lodash";
import {
  AgentScheduleStatus,
  StepConditionType,
  StepType,
  type IAppLog,
  type IHandoffSession,
  type IPipelineStep,
  type IWorkflowOutputs,
} from "@/electron/type";
import { workflowOutputStore } from "@/electron/simulator/workflow/output";

export interface IStepRunResult {
  status: AgentScheduleStatus;
  log?: IAppLog | null;
  outputs?: IWorkflowOutputs | null;
}

export interface IStepRunContext {
  // session to pass to runWorkflow. Set when this job receives a session from the
  // previous job OR hands its own session to the next job.
  session?: IHandoffSession;
  // true when this job must keep its profiles + browsers alive for the next job
  handoffToNext: boolean;
  // result of the job that ran right before this one (null for the first job)
  previousResult: IStepRunResult | null;
}

export interface IRunScheduleStepsOption {
  outputScopeId: number;
  jobs: IPipelineStep[];
  session: IHandoffSession;
  shouldSkipStep: (job: IPipelineStep) => boolean;
  // result to report as "previous result" for a job skipped by shouldSkipStep (e.g. the stored
  // log of a job finished before a restart). Without it, a skipped job leaves no previous result.
  getResultOfSkippedStep?: (
    job: IPipelineStep,
  ) => Promise<IStepRunResult | null>;
  runWorkflowStep: (
    job: IPipelineStep,
    context: IStepRunContext,
  ) => Promise<IStepRunResult>;
  runAgentStep: (
    job: IPipelineStep,
    context: IStepRunContext,
  ) => Promise<IStepRunResult>;
  // names of the outputs of a job that was skipped because it finished before an app restart:
  // their values are gone (outputs live in memory only)
  getLostOutputNames?: (job: IPipelineStep) => Promise<string[]>;
  onStepSucceeded?: (job: IPipelineStep) => Promise<void>;
  // called when a workflow job was not run because its condition said skip
  onStepSkipped?: (job: IPipelineStep) => Promise<void>;
  // checked before each step starts — true halts the walk without running it (Stop pipeline)
  shouldCancel?: () => boolean;
  // true halts the walk after a failed step instead of continuing to the next one
  // (Pipeline.onStepFailure = STOP). Default false preserves today's schedule behavior.
  stopOnFailure?: boolean;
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
    status === AgentScheduleStatus.SKIPPED ||
    status === AgentScheduleStatus.RETRYING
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
  const { jobs, session, shouldSkipStep, onStepSucceeded } = option;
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

    if (shouldSkipStep(job)) {
      // nothing ran, so there is no session to receive from this job
      previousHandoffToNext = false;
      if (option.getLostOutputNames && job.type === StepType.WORKFLOW) {
        workflowOutputStore.addLostVariableNames(
          option.outputScopeId,
          await option.getLostOutputNames(job),
        );
      }
      if (option.getResultOfSkippedStep) {
        const resultOfSkippedStep = await option.getResultOfSkippedStep(job);
        if (resultOfSkippedStep) {
          previousResult = resultOfSkippedStep;
        }
      }
      continue;
    }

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
      if (option.stopOnFailure) {
        break;
      }
      continue;
    }
    if (onStepSucceeded) {
      await onStepSucceeded(job);
    }
  }
};

export {
  runJobs,
  sortStepsByOrder,
  isUnsuccessfulStatus,
  shouldSkipByCondition,
};
