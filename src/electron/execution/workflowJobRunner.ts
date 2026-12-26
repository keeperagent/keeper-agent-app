import {
  AgentScheduleStatus,
  StepType,
  type IPipelineStep,
} from "@/electron/type";
import { runManager } from "@/electron/simulator/workflow/runManager";
import type { Workflow } from "@/electron/simulator/workflow/workflow";
import { pipelineStepDB } from "@/electron/database/pipelineStep";
import { executionHistoryService } from "@/electron/service/executionHistoryService";
import { licenseService } from "@/electron/service/licenseService";
import { logEveryWhere } from "@/electron/service/util";
import type { IStepRunContext, IStepRunResult } from "./stepExecutor";

export interface IRunWorkflowStepOptions {
  pipelineExecutionId: number;
  scheduleId?: number;
  scheduleName?: string;
  encryptKeyOverride?: string;
  isCancelled: () => boolean; // the user pressed Stop
  // called once per job that ends in ERROR, so a caller can notify (e.g. Telegram)
  onError?: (job: IPipelineStep, errorMessage: string) => Promise<void>;
}

const WORKFLOW_COMPLETED_RESULT = "Workflow completed";
const NO_PROFILE_RESULT = "No profiles to run";
const TIMEOUT_POLL_INTERVAL_MS = 60_000;

// shown in the history when no profile succeeded
export const getAllFailedMessage = ({
  total,
  success,
}: {
  total: number;
  success: number;
}): string | undefined => {
  if (total === 0 || success > 0) {
    return undefined;
  }
  return `All profiles failed (${total})`;
};

const toStepInput = (job: IPipelineStep) => ({
  pipelineStepId: job.id,
  stepType: StepType.WORKFLOW,
  workflowId: job.workflowId || undefined,
  campaignId: job.campaignId || undefined,
});

const markStepFailed = async (
  job: IPipelineStep,
  pipelineExecutionId: number,
  errorMessage: string,
  onError: IRunWorkflowStepOptions["onError"],
  runningStepId?: number,
): Promise<IStepRunResult> => {
  let step;
  if (runningStepId) {
    step = await executionHistoryService.finishStep(
      pipelineExecutionId,
      runningStepId,
      {
        status: AgentScheduleStatus.ERROR,
        errorMessage,
      },
    );
  } else {
    step = await executionHistoryService.failStep(
      pipelineExecutionId,
      toStepInput(job),
      errorMessage,
    );
  }
  if (onError) {
    await onError(job, errorMessage);
  }
  return { status: AgentScheduleStatus.ERROR, step };
};

const startTimeoutEnforcer = (
  job: IPipelineStep,
  scheduleName: string | undefined,
  run: Workflow,
): { stop: () => void; didTimeOut: () => boolean } => {
  const timeoutMs = (job.timeout || 0) * 60_000;
  if (!timeoutMs) {
    return { stop: () => {}, didTimeOut: () => false };
  }

  let timedOut = false;
  const timer = setInterval(async () => {
    // the time in the queue does not count
    const { workingSince } = run;
    if (timedOut || !workingSince || Date.now() - workingSince <= timeoutMs) {
      return;
    }
    timedOut = true;
    await run.stopWorkflow();
    logEveryWhere({
      workflowId: job.workflowId,
      campaignId: job.campaignId,
      message: `job timeout, schedule: ${scheduleName} - jobId: ${job.id}`,
    });
  }, TIMEOUT_POLL_INTERVAL_MS);

  return {
    stop: () => clearInterval(timer),
    didTimeOut: () => timedOut,
  };
};

export const runWorkflowStep = async (
  job: IPipelineStep,
  context: IStepRunContext,
  options: IRunWorkflowStepOptions,
): Promise<IStepRunResult> => {
  const {
    pipelineExecutionId,
    scheduleId,
    scheduleName,
    encryptKeyOverride,
    isCancelled,
    onError,
  } = options;

  if (!job.workflowId || !job.campaignId) {
    return markStepFailed(
      job,
      pipelineExecutionId,
      "Missing workflowId or campaignId",
      onError,
    );
  }

  let jobEncryptKey = encryptKeyOverride;
  if (jobEncryptKey === undefined) {
    const [stepEncryptKey, encryptKeyErr] = await pipelineStepDB.getEncryptKey(
      job.id!,
    );
    if (encryptKeyErr) {
      return markStepFailed(
        job,
        pipelineExecutionId,
        encryptKeyErr.message,
        onError,
      );
    }
    jobEncryptKey = stepEncryptKey || "";
  }

  if (licenseService.isFreeTier) {
    return markStepFailed(
      job,
      pipelineExecutionId,
      "Free tier job limit exceeded",
      onError,
    );
  }

  let overrideListVariable;
  if (job.toolContextJson) {
    try {
      const parsed = JSON.parse(job.toolContextJson);
      if (Array.isArray(parsed.workflowVariables)) {
        overrideListVariable = parsed.workflowVariables;
      }
    } catch {
      logEveryWhere({
        message: `runWorkflowStep: failed to parse toolContextJson for job ${job.id}`,
      });
    }
  }

  const runningStep = await executionHistoryService.startStep(
    pipelineExecutionId,
    toStepInput(job),
  );
  logEveryWhere({
    workflowId: job.workflowId,
    campaignId: job.campaignId,
    message: `job trigger, schedule: ${scheduleName} - jobId: ${job.id}`,
  });

  // Stop was pressed a moment ago, when there was no run to stop yet
  if (isCancelled()) {
    return { status: AgentScheduleStatus.INTERRUPTED, step: runningStep };
  }
  const { run, finished } = runManager.start({
    workflowId: job.workflowId,
    campaignId: job.campaignId,
    encryptKey: jobEncryptKey,
    overrideListVariable,
    // all steps of a pipeline share one campaign, so without this a step finds every profile already
    // finished by the step before. After a handoff only the profiles that were handed over go on
    shouldResetRound: !context.isAfterHandoff,
    session: context.session,
    handoffToNext: context.handoffToNext,
    pipelineExecutionId,
    pipelineId: job.pipelineId,
    pipelineStepId: job.id,
    scheduleId,
  });

  let runError: Error | null = null;
  const runPromise = finished.catch((err: Error) => {
    runError = err;
    return null;
  });

  const timeoutEnforcer = startTimeoutEnforcer(job, scheduleName, run);

  const outputs = await runPromise;
  timeoutEnforcer.stop();

  if (timeoutEnforcer.didTimeOut()) {
    return markStepFailed(
      job,
      pipelineExecutionId,
      "Job timeout",
      onError,
      runningStep?.id,
    );
  }
  if (runError) {
    return markStepFailed(
      job,
      pipelineExecutionId,
      (runError as Error).message || "Workflow run failed",
      onError,
      runningStep?.id,
    );
  }

  logEveryWhere({
    workflowId: job.workflowId,
    campaignId: job.campaignId,
    message: `job done, schedule: ${scheduleName} - jobId: ${job.id}`,
  });
  const profileCount = run.getProfileCount();
  const hasProfile = profileCount.total + profileCount.skipped > 0;
  const result = hasProfile ? WORKFLOW_COMPLETED_RESULT : NO_PROFILE_RESULT;
  // only for the history: the pipeline goes on as before
  const allFailedMessage = getAllFailedMessage(profileCount);
  const step = runningStep?.id
    ? await executionHistoryService.finishStep(
        pipelineExecutionId,
        runningStep.id,
        {
          status: allFailedMessage
            ? AgentScheduleStatus.ERROR
            : AgentScheduleStatus.SUCCESS,
          result: allFailedMessage ? undefined : result,
          errorMessage: allFailedMessage,
          outputs,
          profileTotal: profileCount.total,
          profileSuccess: profileCount.success,
          profileFailed: profileCount.failed,
        },
      )
    : null;
  return {
    status: AgentScheduleStatus.SUCCESS,
    step,
    result,
    outputs,
  };
};
