import {
  AgentScheduleStatus,
  StepType,
  type IPipelineStep,
} from "@/electron/type";
import { workflowManager } from "@/electron/simulator/workflow";
import type { Workflow } from "@/electron/simulator/workflow/workflow";
import { pipelineStepDB } from "@/electron/database/pipelineStep";
import { executionHistoryService } from "@/electron/service/executionHistoryService";
import { CampaignProfileModel } from "@/electron/database";
import { licenseService } from "@/electron/service/licenseService";
import { logEveryWhere, sleep } from "@/electron/service/util";
import type { IStepRunContext, IStepRunResult } from "./stepExecutor";

export interface IRunWorkflowStepOptions {
  executionId: number;
  scheduleName?: string;
  // reset every campaign profile's round counter before this run (fresh cron fire — not a resume)
  shouldResetRound: boolean;
  encryptKeyOverride?: string;
  // called once per job that ends in ERROR, so a caller can notify (e.g. Telegram)
  onError?: (job: IPipelineStep, errorMessage: string) => Promise<void>;
}

const WORKFLOW_COMPLETED_RESULT = "Workflow completed";
const TIMEOUT_POLL_INTERVAL_MS = 60_000;
const WAIT_FOR_BROWSER_SLOT_POLL_MS = 30_000;
const MONITOR_POLL_MS = 1_000;

const toStepInput = (job: IPipelineStep) => ({
  pipelineStepId: job.id,
  stepType: StepType.WORKFLOW,
  workflowId: job.workflowId || undefined,
  campaignId: job.campaignId || undefined,
});

const markStepFailed = async (
  job: IPipelineStep,
  executionId: number,
  errorMessage: string,
  onError: IRunWorkflowStepOptions["onError"],
  runningStepId?: number,
): Promise<IStepRunResult> => {
  let step;
  if (runningStepId) {
    step = await executionHistoryService.finishStep(
      executionId,
      runningStepId,
      { status: AgentScheduleStatus.ERROR, errorMessage },
    );
  } else {
    step = await executionHistoryService.failStep(
      executionId,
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
  executionId: number,
  scheduleName: string | undefined,
  startedAt: number,
  workflow: Workflow,
): { stop: () => void; didTimeOut: () => boolean } => {
  const timeoutMs = (job.timeout || 0) * 60_000;
  if (!timeoutMs) {
    return { stop: () => {}, didTimeOut: () => false };
  }

  let timedOut = false;
  const timer = setInterval(async () => {
    if (timedOut || Date.now() - startedAt <= timeoutMs) {
      return;
    }
    timedOut = true;
    await workflow.stopWorkflow();
    workflowManager.clearWorkflow(
      job.workflowId!,
      job.campaignId!,
      executionId,
    );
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
    executionId,
    scheduleName,
    shouldResetRound,
    encryptKeyOverride,
    onError,
  } = options;

  if (!job.workflowId || !job.campaignId) {
    return markStepFailed(
      job,
      executionId,
      "Missing workflowId or campaignId",
      onError,
    );
  }

  let shouldWaitForBrowserSlot = await workflowManager.shouldWaitBeforeRun(
    job.campaignId,
  );
  while (shouldWaitForBrowserSlot) {
    await sleep(WAIT_FOR_BROWSER_SLOT_POLL_MS);
    shouldWaitForBrowserSlot = await workflowManager.shouldWaitBeforeRun(
      job.campaignId,
    );
  }

  if (shouldResetRound) {
    await CampaignProfileModel.update(
      { round: 0 },
      { where: { campaignId: job.campaignId } },
    );
  }

  let jobEncryptKey = encryptKeyOverride;
  if (jobEncryptKey === undefined) {
    const [stepEncryptKey, encryptKeyErr] = await pipelineStepDB.getEncryptKey(
      job.id!,
    );
    if (encryptKeyErr) {
      return markStepFailed(job, executionId, encryptKeyErr.message, onError);
    }
    jobEncryptKey = stepEncryptKey || "";
  }

  if (licenseService.isFreeTier) {
    return markStepFailed(
      job,
      executionId,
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

  const workflow = await workflowManager.getWorkflow(
    job.workflowId,
    job.campaignId,
    executionId,
  );

  const runningStep = await executionHistoryService.startStep(
    executionId,
    toStepInput(job),
  );
  logEveryWhere({
    workflowId: job.workflowId,
    campaignId: job.campaignId,
    message: `job trigger, schedule: ${scheduleName} - jobId: ${job.id}`,
  });

  let runError: Error | null = null;
  const runPromise = workflow
    .runWorkflow(
      jobEncryptKey || "",
      overrideListVariable,
      context.session,
      context.handoffToNext,
      { jobId: job.id },
    )
    .catch((err: Error) => {
      runError = err;
      return null;
    });

  const timeoutEnforcer = startTimeoutEnforcer(
    job,
    executionId,
    scheduleName,
    runningStep?.startedAt || Date.now(),
    workflow,
  );

  while (workflow.monitor.isRunning) {
    await sleep(MONITOR_POLL_MS);
  }

  const outputs = await runPromise;
  timeoutEnforcer.stop();

  if (timeoutEnforcer.didTimeOut()) {
    return markStepFailed(
      job,
      executionId,
      "Job timeout",
      onError,
      runningStep?.id,
    );
  }
  if (runError) {
    return markStepFailed(
      job,
      executionId,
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
  const profileCount = workflow.getProfileCount();
  const step = runningStep?.id
    ? await executionHistoryService.finishStep(executionId, runningStep.id, {
        status: AgentScheduleStatus.SUCCESS,
        result: WORKFLOW_COMPLETED_RESULT,
        outputs,
        profileTotal: profileCount.total,
        profileSuccess: profileCount.success,
        profileFailed: profileCount.failed,
      })
    : null;
  return {
    status: AgentScheduleStatus.SUCCESS,
    step,
    result: WORKFLOW_COMPLETED_RESULT,
    outputs,
  };
};
