import {
  AgentScheduleStatus,
  AppLogType,
  JobType,
  type IJob,
  type IAppLog,
} from "@/electron/type";
import { workflowManager } from "@/electron/simulator/workflow";
import type { Workflow } from "@/electron/simulator/workflow/workflow";
import { jobDB } from "@/electron/database/job";
import { appLogDB } from "@/electron/database/appLog";
import { CampaignProfileModel } from "@/electron/database";
import { licenseService } from "@/electron/service/licenseService";
import { logEveryWhere, sleep } from "@/electron/service/util";
import { getLostVariableNamesUsed } from "@/electron/simulator/workflow/output";
import { workflowDB } from "@/electron/database/workflow";
import type { IJobRunContext, IJobRunResult } from "./jobExecutor";

export interface IRunWorkflowJobOptions {
  scheduleId: number;
  scheduleName?: string;
  // reset every campaign profile's round counter before this run (fresh cron fire — not a resume)
  shouldResetRound: boolean;
  // called once per job that ends in ERROR, so a caller can notify (e.g. Telegram)
  onError?: (job: IJob, errorMessage: string) => Promise<void>;
}

const TIMEOUT_POLL_INTERVAL_MS = 60_000;
const WAIT_FOR_BROWSER_SLOT_POLL_MS = 30_000;
const MONITOR_POLL_MS = 1_000;

const createJobLog = (
  scheduleId: number,
  job: IJob,
  status: AgentScheduleStatus,
  errorMessage?: string,
) =>
  appLogDB.createAppLog({
    logType: AppLogType.SCHEDULE,
    scheduleId,
    jobId: job.id,
    action: JobType.WORKFLOW,
    status,
    errorMessage,
    startedAt: Date.now(),
    finishedAt: status === AgentScheduleStatus.RUNNING ? undefined : Date.now(),
  });

const markJobFailed = async (
  job: IJob,
  scheduleId: number,
  errorMessage: string,
  onError: IRunWorkflowJobOptions["onError"],
  logEntryId?: number,
): Promise<IJobRunResult> => {
  let log: IAppLog | null;
  if (logEntryId) {
    [log] = await appLogDB.updateAppLog(logEntryId, {
      status: AgentScheduleStatus.ERROR,
      errorMessage,
      finishedAt: Date.now(),
    });
  } else {
    [log] = await createJobLog(
      scheduleId,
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
  job: IJob,
  scheduleId: number,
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
    workflowManager.clearWorkflow(job.workflowId!, job.campaignId!, scheduleId);
    await jobDB.notifyJobTimeout(job);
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

export const runWorkflowJob = async (
  job: IJob,
  context: IJobRunContext,
  options: IRunWorkflowJobOptions,
): Promise<IJobRunResult> => {
  const { scheduleId, scheduleName, shouldResetRound, onError } = options;

  if (!job.workflowId || !job.campaignId) {
    return markJobFailed(
      job,
      scheduleId,
      "Missing workflowId or campaignId",
      onError,
    );
  }

  if (await jobDB.checkJobTimeout(job)) {
    await jobDB.notifyJobTimeout(job);
    logEveryWhere({
      workflowId: job.workflowId,
      campaignId: job.campaignId,
      message: `job timeout before start, schedule: ${scheduleName} - jobId: ${job.id}`,
    });
    return markJobFailed(job, scheduleId, "Job timeout", onError);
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

  const [jobEncryptKey, encryptKeyErr] = await jobDB.getEncryptKey(job.id!);
  if (encryptKeyErr) {
    return markJobFailed(job, scheduleId, encryptKeyErr.message, onError);
  }

  if (licenseService.isFreeTier) {
    return markJobFailed(
      job,
      scheduleId,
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
        message: `runWorkflowJob: failed to parse toolContextJson for job ${job.id}`,
      });
    }
  }

  // outputs live in memory only: after an app restart a finished job's outputs are gone
  const [workflowToRun] = await workflowDB.getOneWorkflow(job.workflowId);
  const lostVariableNames = getLostVariableNamesUsed(
    workflowToRun?.data,
    scheduleId,
  );
  if (lostVariableNames.length > 0) {
    return markJobFailed(
      job,
      scheduleId,
      `Output ${lostVariableNames.join(", ")} of an earlier job is not available after an app restart`,
      onError,
    );
  }

  const workflow = await workflowManager.getWorkflow(
    job.workflowId,
    job.campaignId,
    scheduleId,
  );

  const [logEntry] = await createJobLog(
    scheduleId,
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
    scheduleId,
    scheduleName,
    logEntry!.startedAt!,
    workflow,
  );

  while (workflow.monitor.isRunning) {
    await sleep(MONITOR_POLL_MS);
  }
  timeoutEnforcer.stop();

  if (timeoutEnforcer.didTimeOut()) {
    return markJobFailed(job, scheduleId, "Job timeout", onError, logEntry?.id);
  }

  // the monitor stops before the run writes its outputs, so wait for the run itself
  const outputs = await runPromise;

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
