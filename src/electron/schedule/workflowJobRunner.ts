import {
  AgentScheduleStatus,
  AppLogType,
  StepType,
  type IPipelineStep,
  type IAppLog,
} from "@/electron/type";
import { workflowManager } from "@/electron/simulator/workflow";
import type { Workflow } from "@/electron/simulator/workflow/workflow";
import { pipelineStepDB } from "@/electron/database/pipelineStep";
import { appLogDB } from "@/electron/database/appLog";
import { CampaignProfileModel } from "@/electron/database";
import { licenseService } from "@/electron/service/licenseService";
import { logEveryWhere, sleep } from "@/electron/service/util";
import { getLostVariableNamesUsed } from "@/electron/simulator/workflow/output";
import { workflowDB } from "@/electron/database/workflow";
import type { IStepRunContext, IStepRunResult } from "./stepExecutor";

export interface IRunWorkflowStepOptions {
  // 0 for a run not triggered by a schedule (a standalone pipeline run)
  scheduleId: number;
  // undefined for a plain
  pipelineId?: number;
  runId: number;
  scheduleName?: string;
  // reset every campaign profile's round counter before this run (fresh cron fire — not a resume)
  shouldResetRound: boolean;
  encryptKeyOverride?: string;
  // called once per job that ends in ERROR, so a caller can notify (e.g. Telegram)
  onError?: (job: IPipelineStep, errorMessage: string) => Promise<void>;
}

const TIMEOUT_POLL_INTERVAL_MS = 60_000;
const WAIT_FOR_BROWSER_SLOT_POLL_MS = 30_000;
const MONITOR_POLL_MS = 1_000;

const createStepLog = (
  scheduleId: number,
  pipelineId: number | undefined,
  job: IPipelineStep,
  status: AgentScheduleStatus,
  errorMessage?: string,
) =>
  appLogDB.createAppLog({
    logType: AppLogType.SCHEDULE,
    scheduleId,
    pipelineId,
    stepId: job.id,
    workflowId: job.workflowId || undefined,
    campaignId: job.campaignId || undefined,
    action: StepType.WORKFLOW,
    status,
    errorMessage,
    startedAt: Date.now(),
    finishedAt: status === AgentScheduleStatus.RUNNING ? undefined : Date.now(),
  });

const markStepFailed = async (
  job: IPipelineStep,
  scheduleId: number,
  pipelineId: number | undefined,
  errorMessage: string,
  onError: IRunWorkflowStepOptions["onError"],
  logEntryId?: number,
): Promise<IStepRunResult> => {
  let log: IAppLog | null;
  if (logEntryId) {
    [log] = await appLogDB.updateAppLog(logEntryId, {
      status: AgentScheduleStatus.ERROR,
      errorMessage,
      finishedAt: Date.now(),
    });
  } else {
    [log] = await createStepLog(
      scheduleId,
      pipelineId,
      job,
      AgentScheduleStatus.ERROR,
      errorMessage,
    );
  }
  if (onError) {
    await onError(job, errorMessage);
  }
  return { status: AgentScheduleStatus.ERROR, log };
};

const startTimeoutEnforcer = (
  job: IPipelineStep,
  runId: number,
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
    workflowManager.clearWorkflow(job.workflowId!, job.campaignId!, runId);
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
    scheduleId,
    pipelineId,
    runId,
    scheduleName,
    shouldResetRound,
    encryptKeyOverride,
    onError,
  } = options;

  if (!job.workflowId || !job.campaignId) {
    return markStepFailed(
      job,
      scheduleId,
      pipelineId,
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
      return markStepFailed(
        job,
        scheduleId,
        pipelineId,
        encryptKeyErr.message,
        onError,
      );
    }
    jobEncryptKey = stepEncryptKey || "";
  }

  if (licenseService.isFreeTier) {
    return markStepFailed(
      job,
      scheduleId,
      pipelineId,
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

  // outputs live in memory only: after an app restart a finished job's outputs are gone
  const [workflowToRun] = await workflowDB.getOneWorkflow(job.workflowId);
  const lostVariableNames = getLostVariableNamesUsed(
    workflowToRun?.data,
    runId,
  );
  if (lostVariableNames.length > 0) {
    return markStepFailed(
      job,
      scheduleId,
      pipelineId,
      `Output ${lostVariableNames.join(", ")} of an earlier job is not available after an app restart`,
      onError,
    );
  }

  const workflow = await workflowManager.getWorkflow(
    job.workflowId,
    job.campaignId,
    runId,
  );

  const [logEntry] = await createStepLog(
    scheduleId,
    pipelineId,
    job,
    AgentScheduleStatus.RUNNING,
  );
  logEveryWhere({
    workflowId: job.workflowId,
    campaignId: job.campaignId,
    message: `job trigger, schedule: ${scheduleName} - jobId: ${job.id}`,
  });

  const runPromise = workflow
    .runWorkflow(
      jobEncryptKey || "",
      overrideListVariable,
      context.session,
      context.handoffToNext,
      { jobId: job.id },
    )
    .catch(() => null);

  const timeoutEnforcer = startTimeoutEnforcer(
    job,
    runId,
    scheduleName,
    logEntry!.startedAt!,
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
      scheduleId,
      pipelineId,
      "Job timeout",
      onError,
      logEntry?.id,
    );
  }

  logEveryWhere({
    workflowId: job.workflowId,
    campaignId: job.campaignId,
    message: `job done, schedule: ${scheduleName} - jobId: ${job.id}`,
  });
  const [updated] = await appLogDB.updateAppLog(logEntry!.id!, {
    status: AgentScheduleStatus.SUCCESS,
    result: "Workflow completed",
    finishedAt: Date.now(),
  });
  return { status: AgentScheduleStatus.SUCCESS, log: updated!, outputs };
};
