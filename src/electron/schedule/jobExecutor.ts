import _ from "lodash";
import {
  AgentScheduleStatus,
  JobConditionType,
  JobType,
  type IAppLog,
  type IHandoffSession,
  type IJob,
  type IWorkflowOutputs,
} from "@/electron/type";
import { workflowOutputStore } from "@/electron/simulator/workflow/output";

export interface IJobRunResult {
  status: AgentScheduleStatus;
  log?: IAppLog | null;
  outputs?: IWorkflowOutputs | null;
}

export interface IJobRunContext {
  // session to pass to runWorkflow. Set when this job receives a session from the
  // previous job OR hands its own session to the next job.
  session?: IHandoffSession;
  // true when this job must keep its profiles + browsers alive for the next job
  handoffToNext: boolean;
  // result of the job that ran right before this one (null for the first job)
  previousResult: IJobRunResult | null;
}

export interface IRunScheduleJobsOption {
  scheduleId: number;
  jobs: IJob[];
  session: IHandoffSession;
  shouldSkipJob: (job: IJob) => boolean;
  // result to report as "previous result" for a job skipped by shouldSkipJob (e.g. the stored
  // log of a job finished before a restart). Without it, a skipped job leaves no previous result.
  getResultOfSkippedJob?: (job: IJob) => Promise<IJobRunResult | null>;
  runWorkflowJob: (
    job: IJob,
    context: IJobRunContext,
  ) => Promise<IJobRunResult>;
  runAgentJob: (job: IJob, context: IJobRunContext) => Promise<IJobRunResult>;
  // names of the outputs of a job that was skipped because it finished before an app restart:
  // their values are gone (outputs live in memory only)
  getLostOutputNames?: (job: IJob) => Promise<string[]>;
  onJobSucceeded?: (job: IJob) => Promise<void>;
  // called when a workflow job was not run because its condition said skip
  onJobSkipped?: (job: IJob) => Promise<void>;
}

const sortJobsByOrder = (listJob: IJob[]): IJob[] => {
  return _.orderBy(listJob || [], ["order"], ["asc"]);
};

const isUnsuccessfulStatus = (status?: AgentScheduleStatus): boolean => {
  return (
    status === AgentScheduleStatus.ERROR ||
    status === AgentScheduleStatus.SKIPPED ||
    status === AgentScheduleStatus.RETRYING
  );
};

const shouldSkipByCondition = (
  job: IJob,
  previousResult: IJobRunResult | null,
): boolean => {
  if (job.conditionType !== JobConditionType.SKIP_IF_PREV_FAILED) {
    return false;
  }
  if (!previousResult) {
    return false;
  }
  return isUnsuccessfulStatus(previousResult.status);
};

const runScheduleJobs = async (option: IRunScheduleJobsOption) => {
  workflowOutputStore.startSchedule(option.scheduleId);
  try {
    await runJobsInOrder(option);
  } finally {
    workflowOutputStore.endSchedule(option.scheduleId);
  }
};

const runJobsInOrder = async (option: IRunScheduleJobsOption) => {
  const { jobs, session, shouldSkipJob, onJobSucceeded } = option;
  const orderedJobs = sortJobsByOrder(jobs);

  let previousResult: IJobRunResult | null = null;
  let previousHandoffToNext = false; // did the previous job hand off its session?

  for (let jobIndex = 0; jobIndex < orderedJobs.length; jobIndex++) {
    const job = orderedJobs[jobIndex];
    const isLastJob = jobIndex === orderedJobs.length - 1;
    const currentHandoffToNext = !isLastJob && Boolean(job.handoffToNext);

    if (shouldSkipJob(job)) {
      // nothing ran, so there is no session to receive from this job
      previousHandoffToNext = false;
      if (option.getLostOutputNames && job.type === JobType.WORKFLOW) {
        workflowOutputStore.addLostVariableNames(
          option.scheduleId,
          await option.getLostOutputNames(job),
        );
      }
      if (option.getResultOfSkippedJob) {
        const resultOfSkippedJob = await option.getResultOfSkippedJob(job);
        if (resultOfSkippedJob) {
          previousResult = resultOfSkippedJob;
        }
      }
      continue;
    }

    if (
      job.type === JobType.WORKFLOW &&
      shouldSkipByCondition(job, previousResult)
    ) {
      if (option.onJobSkipped) {
        await option.onJobSkipped(job);
      }
      // a skipped job counts as unsuccessful, so a chain of dependent jobs is skipped together
      previousResult = { status: AgentScheduleStatus.SKIPPED };
      previousHandoffToNext = false;
      continue;
    }

    const context: IJobRunContext = {
      session:
        previousHandoffToNext || currentHandoffToNext ? session : undefined,
      handoffToNext: currentHandoffToNext,
      previousResult,
    };

    let result: IJobRunResult;
    if (job.type === JobType.WORKFLOW) {
      result = await option.runWorkflowJob(job, context);
    } else {
      result = await option.runAgentJob(job, context);
    }

    // profiles this job handed off become available to the next job only now
    session.commitHandoff();
    previousResult = result;
    previousHandoffToNext = currentHandoffToNext;
    if (job.type === JobType.WORKFLOW && !isUnsuccessfulStatus(result.status)) {
      workflowOutputStore.addJobOutputs(option.scheduleId, result.outputs);
    }
    if (isUnsuccessfulStatus(result.status)) {
      continue;
    }
    if (onJobSucceeded) {
      await onJobSucceeded(job);
    }
  }
};

export {
  runScheduleJobs,
  sortJobsByOrder,
  isUnsuccessfulStatus,
  shouldSkipByCondition,
};
