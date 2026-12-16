import { masterPasswordManager } from "@/electron/service/masterPassword";
import { scheduleDB } from "@/electron/database/schedule";
import { pipelineDB } from "@/electron/database/pipeline";
import { appLogDB } from "@/electron/database/appLog";
import { workflowDB } from "@/electron/database/workflow";
import { CampaignProfileModel } from "@/electron/database";
import { licenseService } from "@/electron/service/licenseService";
import { workflowOutputStore } from "@/electron/simulator/workflow/output";
import { logEveryWhere, sleep } from "@/electron/service/util";
import { workflowManager } from "@/electron/simulator/workflow";
import { HandoffSession } from "@/electron/simulator/workflow/handoffSession";
import { runJobs, type IStepRunResult } from "@/electron/schedule/stepExecutor";
import { runWorkflowStep } from "@/electron/schedule/workflowJobRunner";
import { runAgentStep } from "@/electron/schedule/agentJobRunner";
import { getPreference } from "@/electron/schedule/scheduleMaintenance";
import { notifyStepFailure } from "@/electron/schedule/util";
import { SCHEDULE_REPEAT } from "@/electron/constant";
import type {
  ISchedule,
  IScheduleStep,
  IPipelineStep,
  IAppLog,
} from "@/electron/type";
import {
  ScheduleStepTargetType,
  StepType,
  AgentScheduleStatus,
  AppLogType,
  PIPELINE_RUN_ACTION,
} from "@/electron/type";

const toStepRunResult = (log: IAppLog): IStepRunResult => ({
  status: (log.status as AgentScheduleStatus) || AgentScheduleStatus.ERROR,
  log,
});

const MAX_CONCURRENT_RUNS = 2;
const MAX_OUTPUT_TEXT_FOR_AGENT = 10_000;
const RESUME_POLL_INTERVAL_MS = 30_000;
const WAIT_FOR_BROWSER_SLOT_POLL_MS = 30_000;

let runIdSeq = Date.now();
const mintRunId = (): number => ++runIdSeq;

class RunCoordinator {
  // "schedule:<id>", "workflow:<workflowId>:<campaignId>" for a manual workflow run, or
  // "pipeline:<pipelineId>:<campaignId>" for a manual pipeline run
  private runningRunKeys = new Set<string>();
  // runKeys an explicit Stop request has asked to halt
  private cancelledRunKeys = new Set<string>();
  // live progress for a running pipeline, keyed by its runKey
  private pipelineProgress = new Map<
    string,
    { stepIndex: number; totalSteps: number; currentStepId?: number }
  >();
  private activeRunIdByPipelineKey = new Map<string, number>();

  private scheduleRunKey = (scheduleId: number): string =>
    `schedule:${scheduleId}`;
  private workflowRunKey = (workflowId: number, campaignId: number): string =>
    `workflow:${workflowId}:${campaignId}`;
  private pipelineRunKey = (pipelineId: number, campaignId: number): string =>
    `pipeline:${pipelineId}:${campaignId}`;

  canStartNow = async (
    scheduleId: number,
  ): Promise<{ canStart: boolean; reason?: string }> => {
    if (this.runningRunKeys.has(this.scheduleRunKey(scheduleId))) {
      return {
        canStart: false,
        reason: "Previous run of this schedule is still running",
      };
    }
    if (getPreference()?.isStopAllSchedule) {
      return { canStart: false, reason: "All schedules are currently stopped" };
    }

    const [schedule] = await scheduleDB.getOneSchedule(scheduleId);
    if (!schedule) {
      return { canStart: false, reason: "Schedule not found" };
    }
    if (!schedule.isActive) {
      return { canStart: false, reason: "Schedule is not active" };
    }
    if (
      !schedule.cronExpr &&
      schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT &&
      schedule.isCompleted
    ) {
      return { canStart: false, reason: "Schedule is already completed" };
    }

    const needsUnlock = this.scheduleNeedsUnlock(schedule.listStep || []);
    if (needsUnlock && !masterPasswordManager.isMasterPasswordSet()) {
      return { canStart: false, reason: "App is locked" };
    }

    if (this.runningRunKeys.size >= MAX_CONCURRENT_RUNS) {
      return { canStart: false, reason: "Concurrency limit reached" };
    }
    if ((schedule.listStep || []).length === 0) {
      return { canStart: false, reason: "Schedule has no steps" };
    }

    return { canStart: true };
  };

  private scheduleNeedsUnlock = (
    listScheduleStep: IScheduleStep[],
  ): boolean => {
    return listScheduleStep.some((scheduleStep) => {
      if (scheduleStep.targetType !== ScheduleStepTargetType.PIPELINE) {
        return false;
      }
      return (scheduleStep.targetPipeline?.listStep || []).some(
        (pipelineStep) =>
          pipelineStep.type === StepType.AGENT || pipelineStep.hasEncryptKey,
      );
    });
  };

  canStartWorkflowRun = (
    workflowId: number,
    campaignId: number,
  ): { canStart: boolean; reason?: string } => {
    if (this.runningRunKeys.has(this.workflowRunKey(workflowId, campaignId))) {
      return {
        canStart: false,
        reason: "This workflow is already running on this campaign",
      };
    }
    if (this.runningRunKeys.size >= MAX_CONCURRENT_RUNS) {
      return { canStart: false, reason: "Concurrency limit reached" };
    }
    return { canStart: true };
  };

  reserveWorkflowRun = (workflowId: number, campaignId: number): void => {
    this.runningRunKeys.add(this.workflowRunKey(workflowId, campaignId));
  };

  releaseWorkflowRun = (workflowId: number, campaignId: number): void => {
    this.runningRunKeys.delete(this.workflowRunKey(workflowId, campaignId));
  };

  runNow = async (
    scheduleId: number,
  ): Promise<{ started: boolean; reason?: string }> => {
    const decision = await this.canStartNow(scheduleId);
    if (!decision.canStart) {
      return { started: false, reason: decision.reason };
    }

    this.runSchedule(scheduleId, true).catch((err: any) => {
      logEveryWhere({
        message: `RunCoordinator: runNow(${scheduleId}) error: ${err?.message}`,
      });
    });
    return { started: true };
  };

  private getPreviousLog = (
    previousResult: IStepRunResult | null,
  ): IAppLog | null => {
    if (!previousResult) {
      return null;
    }
    return previousResult.log || ({ status: previousResult.status } as IAppLog);
  };

  resumeInterruptedSchedules = async (): Promise<void> => {
    const [listSchedule] = await scheduleDB.getRunningSchedulesToResume();
    const listScheduleToResume = (listSchedule || []).filter(
      (schedule) => Boolean(schedule.id) && Boolean(schedule.lastStartedAt),
    );
    if (listScheduleToResume.length === 0) {
      return;
    }

    while (getPreference()?.isStopAllSchedule) {
      await sleep(RESUME_POLL_INTERVAL_MS);
    }
    while (!masterPasswordManager.isMasterPasswordSet()) {
      await sleep(RESUME_POLL_INTERVAL_MS);
    }

    for (const schedule of listScheduleToResume) {
      while (this.runningRunKeys.size >= MAX_CONCURRENT_RUNS) {
        await sleep(RESUME_POLL_INTERVAL_MS);
      }
      logEveryWhere({
        message: `RunCoordinator: resuming interrupted schedule ${schedule.id}`,
      });
      this.runSchedule(schedule.id!, false, true).catch((err: any) => {
        logEveryWhere({
          message: `RunCoordinator: resume error for schedule ${schedule.id}: ${err?.message}`,
        });
      });
    }
  };

  private runWorkflowStepDirect = async (
    scheduleStep: IScheduleStep,
    schedule: ISchedule,
  ): Promise<void> => {
    const workflowId = scheduleStep.targetId!;
    const campaignId = scheduleStep.campaignId || 0;
    const runKey = this.workflowRunKey(workflowId, campaignId);

    if (this.runningRunKeys.has(runKey)) {
      logEveryWhere({
        message: `RunCoordinator: schedule ${schedule.id} step ${scheduleStep.id} skipped — workflow ${workflowId} already running on campaign ${campaignId}`,
      });
      return;
    }

    const [workflowToRun] = await workflowDB.getOneWorkflow(workflowId);
    if (!workflowToRun) {
      logEveryWhere({
        message: `RunCoordinator: schedule ${schedule.id} step ${scheduleStep.id} — workflow ${workflowId} not found`,
      });
      return;
    }

    if (licenseService.isFreeTier) {
      logEveryWhere({
        message: `RunCoordinator: schedule ${schedule.id} step ${scheduleStep.id} skipped — free tier job limit exceeded`,
      });
      return;
    }

    let shouldWaitForBrowserSlot =
      await workflowManager.shouldWaitBeforeRun(campaignId);
    while (shouldWaitForBrowserSlot) {
      await sleep(WAIT_FOR_BROWSER_SLOT_POLL_MS);
      shouldWaitForBrowserSlot =
        await workflowManager.shouldWaitBeforeRun(campaignId);
    }

    if (campaignId) {
      await CampaignProfileModel.update(
        { round: 0 },
        { where: { campaignId } },
      );
    }

    logEveryWhere({
      message: `RunCoordinator: schedule ${schedule.id} running workflow step ${scheduleStep.id} (workflowId=${workflowId})`,
    });

    const [logEntry] = await appLogDB.createAppLog({
      logType: AppLogType.SCHEDULE,
      scheduleId: schedule.id,
      stepId: scheduleStep.id,
      workflowId,
      campaignId: scheduleStep.campaignId || undefined,
      action: StepType.WORKFLOW,
      status: AgentScheduleStatus.RUNNING,
      startedAt: Date.now(),
    });

    const runId = mintRunId();
    this.runningRunKeys.add(runKey);
    const workflow = await workflowManager.getWorkflow(
      workflowId,
      campaignId,
      runId,
    );
    try {
      await workflow.runWorkflow("");
      if (logEntry?.id) {
        await appLogDB.updateAppLog(logEntry.id, {
          status: AgentScheduleStatus.SUCCESS,
          finishedAt: Date.now(),
        });
      }
    } catch (err: any) {
      if (logEntry?.id) {
        await appLogDB.updateAppLog(logEntry.id, {
          status: AgentScheduleStatus.ERROR,
          errorMessage: err?.message || "Workflow run failed",
          finishedAt: Date.now(),
        });
      }
      logEveryWhere({
        message: `RunCoordinator: schedule ${schedule.id} workflow step ${scheduleStep.id} failed: ${err?.message}`,
      });
    } finally {
      workflowManager.clearWorkflow(workflowId, campaignId, runId);
      this.runningRunKeys.delete(runKey);
    }
  };

  runSchedule = async (
    scheduleId: number,
    bypassPause = false,
    isResume = false,
  ): Promise<void> => {
    const runKey = this.scheduleRunKey(scheduleId);
    if (this.runningRunKeys.has(runKey)) {
      await appLogDB.createAppLog({
        logType: AppLogType.SCHEDULE,
        scheduleId,
        status: AgentScheduleStatus.SKIPPED,
        action: "SCHEDULE_RUN",
        errorMessage: "Skipped: previous run of this schedule is still running",
        startedAt: Date.now(),
        finishedAt: Date.now(),
      });
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} skipped — previous run still running`,
      });
      return;
    }

    if (getPreference()?.isStopAllSchedule) {
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} skipped — all schedules are stopped`,
      });
      return;
    }

    logEveryWhere({
      message: `RunCoordinator: runSchedule(${scheduleId}) started`,
    });

    const [schedule] = await scheduleDB.getOneSchedule(scheduleId);
    if (!schedule) {
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} not found`,
      });
      return;
    }

    const needsUnlock = this.scheduleNeedsUnlock(schedule.listStep || []);
    if (needsUnlock && !masterPasswordManager.isMasterPasswordSet()) {
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} skipped — app is locked`,
      });
      return;
    }

    if (!schedule.isActive) {
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} skipped — isActive=${schedule.isActive}`,
      });
      return;
    }
    if (
      !schedule.cronExpr &&
      schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT &&
      schedule.isCompleted
    ) {
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} skipped — already completed`,
      });
      return;
    }
    if (!bypassPause && schedule.isPaused) {
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} skipped — isPaused=${schedule.isPaused}`,
      });
      return;
    }

    if (this.runningRunKeys.size >= MAX_CONCURRENT_RUNS) {
      await appLogDB.createAppLog({
        logType: AppLogType.SCHEDULE,
        scheduleId,
        status: AgentScheduleStatus.SKIPPED,
        action: "SCHEDULE_RUN",
        errorMessage: `Skipped: concurrency limit (${MAX_CONCURRENT_RUNS}) reached`,
        startedAt: Date.now(),
        finishedAt: Date.now(),
      });
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} skipped — concurrency limit reached`,
      });
      return;
    }

    const listScheduleStep: IScheduleStep[] = (schedule.listStep || []).filter(
      (scheduleStep) => scheduleStep.isEnabled !== false,
    );
    if (listScheduleStep.length === 0) {
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} has no steps — nothing to execute`,
      });
      return;
    }

    const runStartedAt = isResume ? schedule.lastStartedAt || 0 : Date.now();
    if (isResume) {
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} resuming — re-running all ${listScheduleStep.length} steps (step-level resume not yet supported)`,
      });
    }

    logEveryWhere({
      message: `RunCoordinator: schedule ${scheduleId} executing ${listScheduleStep.length} step${listScheduleStep.length === 1 ? "" : "s"}`,
    });

    this.runningRunKeys.add(runKey);
    const outputScopeId = scheduleId;
    try {
      if (!isResume) {
        await scheduleDB.setLastStartedAt(scheduleId, runStartedAt);
      }
      await scheduleDB.setIsRunning(scheduleId, true);

      for (const scheduleStep of listScheduleStep) {
        if (getPreference()?.isStopAllSchedule) {
          logEveryWhere({
            message: `RunCoordinator: schedule ${scheduleId} stopping step walk — all schedules stopped`,
          });
          break;
        }

        try {
          if (
            scheduleStep.targetType === ScheduleStepTargetType.PIPELINE &&
            scheduleStep.targetId
          ) {
            await this.executePipeline(
              scheduleStep.targetId,
              scheduleStep.campaignId || 0,
              undefined,
              {
                scheduleId,
                scheduleName: schedule.name,
                outputScopeId,
                runId: mintRunId(),
              },
            );
          } else if (
            scheduleStep.targetType === ScheduleStepTargetType.WORKFLOW &&
            scheduleStep.targetId
          ) {
            await this.runWorkflowStepDirect(scheduleStep, schedule);
          }
        } catch (err: any) {
          logEveryWhere({
            message: `RunCoordinator: schedule ${scheduleId} step ${scheduleStep.id} failed: ${err?.message}`,
          });
        }
      }
    } finally {
      this.runningRunKeys.delete(runKey);
      await scheduleDB.setIsRunning(scheduleId, false, Date.now());
      if (!schedule.cronExpr && schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT) {
        await scheduleDB.updateSchedule({
          id: scheduleId,
          isCompleted: true,
        });
        scheduleTriggerUnregister(scheduleId);
      }
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} finished`,
      });
    }
  };

  getRunningScheduleIds = (): number[] => {
    return Array.from(this.runningRunKeys)
      .filter((key) => key.startsWith("schedule:"))
      .map((key) => Number(key.slice("schedule:".length)));
  };

  getRunningPipelineIds = (): number[] => {
    return Array.from(this.runningRunKeys)
      .filter((key) => key.startsWith("pipeline:"))
      .map((key) => Number(key.split(":")[1]));
  };

  canStartPipelineRun = async (
    pipelineId: number,
    campaignId: number,
  ): Promise<{ canStart: boolean; reason?: string }> => {
    // a manual run's workflow outputs are scoped by pipelineId, so a second run of the same pipeline
    // (on any campaign) would read and overwrite the first one's outputs — allow only one at a time
    if (this.runningRunKeys.has(this.pipelineRunKey(pipelineId, campaignId))) {
      return {
        canStart: false,
        reason: "This pipeline is already running on this campaign",
      };
    }
    const pipelineKeyPrefix = `pipeline:${pipelineId}:`; // must match pipelineRunKey
    const isRunningOnAnotherCampaign = [...this.runningRunKeys].some((runKey) =>
      runKey.startsWith(pipelineKeyPrefix),
    );
    if (isRunningOnAnotherCampaign) {
      return {
        canStart: false,
        reason:
          "This pipeline is already running on another campaign. Wait for it to finish or stop it first",
      };
    }

    const [pipeline] = await pipelineDB.getOnePipeline(pipelineId);
    if (!pipeline) {
      return { canStart: false, reason: "Pipeline not found" };
    }
    const enabledSteps = (pipeline.listStep || []).filter(
      (job) => job.isEnabled !== false,
    );
    if (enabledSteps.length === 0) {
      return { canStart: false, reason: "Pipeline has no enabled steps" };
    }

    const needsUnlock = enabledSteps.some(
      (job) => job.type === StepType.AGENT || job.hasEncryptKey,
    );
    if (needsUnlock && !masterPasswordManager.isMasterPasswordSet()) {
      return { canStart: false, reason: "App is locked" };
    }

    if (this.runningRunKeys.size >= MAX_CONCURRENT_RUNS) {
      return { canStart: false, reason: "Concurrency limit reached" };
    }

    return { canStart: true };
  };

  runPipeline = async (
    pipelineId: number,
    campaignId: number,
    encryptKey?: string,
  ): Promise<{ started: boolean; reason?: string }> => {
    const decision = await this.canStartPipelineRun(pipelineId, campaignId);
    if (!decision.canStart) {
      return { started: false, reason: decision.reason };
    }

    this.executePipeline(pipelineId, campaignId, encryptKey).catch(
      (err: any) => {
        logEveryWhere({
          message: `RunCoordinator: runPipeline(${pipelineId}) error: ${err?.message}`,
        });
      },
    );
    return { started: true };
  };

  private executePipeline = async (
    pipelineId: number,
    campaignId: number,
    encryptKey?: string,
    overrides?: {
      scheduleId?: number;
      scheduleName?: string;
      outputScopeId?: number;
      runId?: number;
    },
  ): Promise<void> => {
    const runKey = this.pipelineRunKey(pipelineId, campaignId);

    const [pipeline] = await pipelineDB.getOnePipeline(pipelineId);
    if (!pipeline) {
      logEveryWhere({
        message: `RunCoordinator: pipeline ${pipelineId} not found`,
      });
      return;
    }

    const jobs: IPipelineStep[] = (pipeline.listStep || [])
      .filter((job) => job.isEnabled !== false)
      .map((job) => ({ ...job, campaignId })); // steps carry no campaignId of their own — supplied at run time

    if (jobs.length === 0) {
      logEveryWhere({
        message: `RunCoordinator: pipeline ${pipelineId} has no enabled steps — nothing to execute`,
      });
      return;
    }

    logEveryWhere({
      message: `RunCoordinator: pipeline ${pipelineId} executing ${jobs.length} step(s) on campaign ${campaignId}`,
    });

    const scheduleId = overrides?.scheduleId || 0;
    const runName = overrides?.scheduleName || pipeline.name || "";
    const outputScopeId = overrides?.outputScopeId ?? pipelineId;
    const runId = overrides?.runId ?? pipelineId;

    const runStartedAt = Date.now();
    this.runningRunKeys.add(runKey);
    this.activeRunIdByPipelineKey.set(runKey, runId);
    const session = new HandoffSession();

    const [runLog] = await appLogDB.createAppLog({
      logType: AppLogType.SCHEDULE,
      pipelineId,
      campaignId,
      action: PIPELINE_RUN_ACTION,
      status: AgentScheduleStatus.RUNNING,
      startedAt: runStartedAt,
    });
    let runStatus = AgentScheduleStatus.SUCCESS;
    try {
      await pipelineDB.setLastStartedAt(pipelineId, runStartedAt);
      await pipelineDB.setIsRunning(pipelineId, true);

      await runJobs({
        outputScopeId,
        jobs,
        session,
        shouldSkipStep: () => false,
        shouldCancel: () => this.cancelledRunKeys.has(runKey),
        onStepStart: (job, stepIndex, totalSteps) => {
          this.pipelineProgress.set(runKey, {
            stepIndex,
            totalSteps,
            currentStepId: job.id,
          });
        },
        runWorkflowStep: async (job, context) => {
          logEveryWhere({
            message: `RunCoordinator: running job ${job.id} (type=${job.type}) for pipeline ${pipelineId}`,
          });
          return runWorkflowStep(job, context, {
            scheduleId,
            pipelineId,
            runId,
            scheduleName: runName,
            shouldResetRound: false,
            encryptKeyOverride: encryptKey,
            onError: (failedStep, errorMessage) =>
              notifyStepFailure(runName, failedStep, errorMessage),
          });
        },
        runAgentStep: async (job, context) => {
          logEveryWhere({
            message: `RunCoordinator: running job ${job.id} (type=${job.type}) for pipeline ${pipelineId}`,
          });
          const log = await runAgentStep(
            scheduleId,
            pipelineId,
            runName,
            job,
            this.getPreviousLog(context.previousResult),
            workflowOutputStore
              .toText(outputScopeId)
              .slice(0, MAX_OUTPUT_TEXT_FOR_AGENT),
            encryptKey,
          );
          return toStepRunResult(log);
        },
        onStepSkipped: async (job) => {
          await appLogDB.createAppLog({
            logType: AppLogType.SCHEDULE,
            scheduleId: overrides?.scheduleId || undefined,
            pipelineId,
            stepId: job.id,
            action: StepType.WORKFLOW,
            status: AgentScheduleStatus.SKIPPED,
            errorMessage: "Condition evaluated to skip",
            startedAt: Date.now(),
            finishedAt: Date.now(),
          });
        },
      });
      if (this.cancelledRunKeys.has(runKey)) {
        runStatus = AgentScheduleStatus.INTERRUPTED;
      }
    } catch (err: any) {
      runStatus = AgentScheduleStatus.ERROR;
      throw err;
    } finally {
      if (runLog?.id) {
        await appLogDB.updateAppLog(runLog.id, {
          status: runStatus,
          finishedAt: Date.now(),
        });
      }
      try {
        await session.destroy();
      } finally {
        this.runningRunKeys.delete(runKey);
        this.cancelledRunKeys.delete(runKey);
        this.pipelineProgress.delete(runKey);
        this.activeRunIdByPipelineKey.delete(runKey);
        await pipelineDB.setIsRunning(pipelineId, false);
      }
      logEveryWhere({
        message: `RunCoordinator: pipeline ${pipelineId} finished`,
      });
    }
  };

  stopAllRunsOfPipeline = async (pipelineId: number): Promise<void> => {
    const keyPrefix = `pipeline:${pipelineId}:`; // must match pipelineRunKey
    const listCampaignId = [...this.runningRunKeys]
      .filter((runKey) => runKey.startsWith(keyPrefix))
      .map((runKey) => Number(runKey.slice(keyPrefix.length)));
    for (const campaignId of listCampaignId) {
      await this.stopPipeline(pipelineId, campaignId, true);
    }
  };

  stopPipeline = async (
    pipelineId: number,
    campaignId: number,
    shouldClearWorkflow = false,
  ): Promise<void> => {
    const runKey = this.pipelineRunKey(pipelineId, campaignId);
    this.cancelledRunKeys.add(runKey);

    const activeRunId = this.activeRunIdByPipelineKey.get(runKey) ?? pipelineId;
    const runningNow = workflowManager
      .getRunningWorkflow()
      .filter(
        (running) =>
          running.runId === activeRunId && running.campaignId === campaignId,
      );
    await Promise.all(
      runningNow.map(async (running) => {
        const workflow = await workflowManager.getWorkflow(
          running.workflowId,
          running.campaignId,
          activeRunId,
        );
        await workflow.stopWorkflow();
        if (shouldClearWorkflow) {
          workflowManager.clearWorkflow(
            running.workflowId,
            running.campaignId,
            activeRunId,
          );
        }
      }),
    );
  };

  getPipelineProgress = (
    pipelineId: number,
    campaignId: number,
  ): {
    stepIndex: number;
    totalSteps: number;
    currentStepId?: number;
  } | null => {
    return (
      this.pipelineProgress.get(this.pipelineRunKey(pipelineId, campaignId)) ||
      null
    );
  };
}

let scheduleTriggerUnregister: (scheduleId: number) => void = () => {};
export const setScheduleTriggerUnregister = (
  unregister: (scheduleId: number) => void,
): void => {
  scheduleTriggerUnregister = unregister;
};

export const runCoordinator = new RunCoordinator();
