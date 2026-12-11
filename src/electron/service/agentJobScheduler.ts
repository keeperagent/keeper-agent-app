import cron from "node-cron";
import { masterPasswordManager } from "@/electron/service/masterPassword";
import { scheduleDB } from "@/electron/database/schedule";
import { appLogDB } from "@/electron/database/appLog";
import { jobDB } from "@/electron/database/job";
import { workflowDB } from "@/electron/database/workflow";
import {
  getOutputConfigsFromWorkflowData,
  workflowOutputStore,
} from "@/electron/simulator/workflow/output";
import { JobModel } from "@/electron/database/index";
import { logEveryWhere, sleep } from "@/electron/service/util";
import { workflowManager } from "@/electron/simulator/workflow";
import { HandoffSession } from "@/electron/simulator/workflow/handoffSession";
import {
  runScheduleJobs,
  type IJobRunResult,
} from "@/electron/schedule/jobExecutor";
import { runWorkflowJob } from "@/electron/schedule/workflowJobRunner";
import {
  runAgentJob,
  startAgentRetryPoller,
  stopAgentRetryPoller,
} from "@/electron/schedule/agentJobRunner";
import {
  startScheduleMaintenance,
  getPreference,
} from "@/electron/schedule/scheduleMaintenance";
import {
  toCronExpr,
  shouldRunToday,
  notifyScheduleFailure,
} from "@/electron/schedule/util";
import { SCHEDULE_REPEAT } from "@/electron/constant";
import type { ISchedule, IJob, IAppLog } from "@/electron/type";
import {
  ScheduleType,
  JobType,
  AgentScheduleStatus,
  AppLogType,
} from "@/electron/type";

const toJobRunResult = (log: IAppLog): IJobRunResult => ({
  status: (log.status as AgentScheduleStatus) || AgentScheduleStatus.ERROR,
  log,
});

const MAX_CONCURRENT_RUNS = 2;
const MAX_OUTPUT_TEXT_FOR_AGENT = 10_000;
const RESUME_POLL_INTERVAL_MS = 30_000;
const POLL_SCHEDULE_IDLE_MS = 60_000;
const POLL_SCHEDULE_TRIGGERED_MS = 1_000;

class AgentJobScheduler {
  private tasks = new Map<number, cron.ScheduledTask>();
  private runningScheduleIds = new Set<number>();

  init = async (): Promise<void> => {
    try {
      await appLogDB.resetRunningScheduleLogs();
      await startScheduleMaintenance();

      const [schedules] = await scheduleDB.getCronDrivenSchedulesToRegister();
      if (schedules) {
        for (const schedule of schedules) {
          try {
            this.register(schedule);
          } catch (err: any) {
            logEveryWhere({
              message: `AgentJobScheduler.init(): failed to register schedule ${schedule.id}: ${err?.message}`,
            });
          }
        }
        logEveryWhere({
          message: `AgentJobScheduler: initialized ${schedules.length} schedule(s)`,
        });
      }

      startAgentRetryPoller();
      this.startManyTimesPerDayPoller();
      // not awaited — it waits for the app to be unlocked
      this.resumeInterruptedSchedules().catch((err: any) => {
        logEveryWhere({
          message: `AgentJobScheduler: resumeInterruptedSchedules error: ${err?.message}`,
        });
      });
    } catch (err: any) {
      logEveryWhere({
        message: `AgentJobScheduler.init() error: ${err?.message}`,
      });
    }
  };

  private resumeInterruptedSchedules = async (): Promise<void> => {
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
      while (this.runningScheduleIds.size >= MAX_CONCURRENT_RUNS) {
        await sleep(RESUME_POLL_INTERVAL_MS);
      }
      logEveryWhere({
        message: `AgentJobScheduler: resuming interrupted schedule ${schedule.id}`,
      });
      this.executeSchedule(schedule.id!, false, true).catch((err: any) => {
        logEveryWhere({
          message: `AgentJobScheduler: resume error for schedule ${schedule.id}: ${err?.message}`,
        });
      });
    }
  };

  private startManyTimesPerDayPoller = async (): Promise<void> => {
    while (true) {
      const preference = getPreference();
      if (!preference || preference.isStopAllSchedule) {
        await sleep(POLL_SCHEDULE_IDLE_MS);
        continue;
      }

      const [schedule] = await scheduleDB.getScheduleToRunMultipleTimesPerDay();
      const triggered = await this.triggerPolledSchedule(schedule);
      await sleep(
        triggered ? POLL_SCHEDULE_TRIGGERED_MS : POLL_SCHEDULE_IDLE_MS,
      );
    }
  };

  private triggerPolledSchedule = async (
    schedule: ISchedule | null,
  ): Promise<boolean> => {
    if (!schedule?.id) {
      return false;
    }

    const maxRunningWorkflow = getPreference()?.maxConcurrentJob || 0;
    if (workflowManager.totalRunningWorkflow() >= maxRunningWorkflow) {
      return false;
    }

    await scheduleDB.updateSchedule({ id: schedule.id, isRunning: true });
    this.executeSchedule(schedule.id, false, false).catch((err: any) => {
      logEveryWhere({
        message: `AgentJobScheduler: trigger error for schedule ${schedule.id}: ${err?.message}`,
      });
    });
    return true;
  };

  register = (schedule: ISchedule): void => {
    if (!schedule.id) {
      return;
    }
    if (
      schedule.type !== ScheduleType.AGENT &&
      schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT &&
      schedule.isCompleted
    ) {
      return;
    }
    const cronExpr =
      schedule.type === ScheduleType.AGENT
        ? schedule.cronExpr
        : toCronExpr(schedule);
    if (!cronExpr) {
      return;
    }
    if (this.tasks.has(schedule.id)) {
      this.unregister(schedule.id);
    }
    if (!cron.validate(cronExpr)) {
      logEveryWhere({
        message: `AgentJobScheduler: invalid cronExpr "${cronExpr}" for schedule ${schedule.id}`,
      });
      return;
    }

    const isDailyWorkflowTrigger =
      schedule.type !== ScheduleType.AGENT &&
      schedule.repeat !== SCHEDULE_REPEAT.NO_REPEAT;

    const task = cron.schedule(cronExpr, () => {
      if (isDailyWorkflowTrigger && !shouldRunToday(schedule.repeat)) {
        return;
      }
      this.executeSchedule(schedule.id!).catch((err) => {
        logEveryWhere({
          message: `AgentJobScheduler: cron fire error for schedule ${schedule.id}: ${err?.message}`,
        });
      });
    });

    this.tasks.set(schedule.id, task);
  };

  unregister = (scheduleId: number): void => {
    const task = this.tasks.get(scheduleId);
    if (!task) {
      return;
    }
    task.stop();
    this.tasks.delete(scheduleId);
  };

  reschedule = (schedule: ISchedule): void => {
    if (!schedule.id) {
      return;
    }
    this.unregister(schedule.id);
    if (schedule.isActive && !schedule.isPaused) {
      this.register(schedule);
    }
  };

  private canStartNow = async (
    scheduleId: number,
  ): Promise<{ canStart: boolean; reason?: string }> => {
    if (this.runningScheduleIds.has(scheduleId)) {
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
      schedule.type !== ScheduleType.AGENT &&
      schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT &&
      schedule.isCompleted
    ) {
      return { canStart: false, reason: "Schedule is already completed" };
    }

    const needsUnlock =
      schedule.type === ScheduleType.AGENT ||
      (schedule.listJob || []).some((job) => job.hasEncryptKey);
    if (needsUnlock && !masterPasswordManager.isMasterPasswordSet()) {
      return { canStart: false, reason: "App is locked" };
    }

    if (this.runningScheduleIds.size >= MAX_CONCURRENT_RUNS) {
      return { canStart: false, reason: "Concurrency limit reached" };
    }
    if ((schedule.listJob || []).length === 0) {
      return { canStart: false, reason: "Schedule has no jobs" };
    }

    return { canStart: true };
  };

  runNow = async (
    scheduleId: number,
  ): Promise<{ started: boolean; reason?: string }> => {
    const decision = await this.canStartNow(scheduleId);
    if (!decision.canStart) {
      return { started: false, reason: decision.reason };
    }

    this.executeSchedule(scheduleId, true).catch((err: any) => {
      logEveryWhere({
        message: `AgentJobScheduler: runNow(${scheduleId}) error: ${err?.message}`,
      });
    });
    return { started: true };
  };

  markJobCompleted = async (jobId: number): Promise<void> => {
    const [job] = await jobDB.getOneJob(jobId);
    if (!job?.workflowId || !job?.campaignId || !job?.scheduleId) {
      return;
    }

    const workflow = await workflowManager.getWorkflow(
      job.workflowId,
      job.campaignId,
      job.scheduleId,
    );
    workflow.monitor.stopAllThread();

    await jobDB.updateJob({
      id: job.id!,
      isCompleted: true,
      isRunning: false,
    });
  };

  private getPreviousLog = (
    previousResult: IJobRunResult | null,
  ): IAppLog | null => {
    if (!previousResult) {
      return null;
    }
    return previousResult.log || ({ status: previousResult.status } as IAppLog);
  };

  private executeSchedule = async (
    scheduleId: number,
    bypassPause = false,
    isResume = false,
  ): Promise<void> => {
    if (this.runningScheduleIds.has(scheduleId)) {
      await appLogDB.createAppLog({
        logType: AppLogType.SCHEDULE,
        scheduleId,
        status: AgentScheduleStatus.SKIPPED,
        action: ScheduleType.AGENT,
        errorMessage: "Skipped: previous run of this schedule is still running",
        startedAt: Date.now(),
        finishedAt: Date.now(),
      });
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} skipped — previous run still running`,
      });
      return;
    }

    if (getPreference()?.isStopAllSchedule) {
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} skipped — all schedules are stopped`,
      });
      return;
    }

    logEveryWhere({
      message: `AgentJobScheduler: executeSchedule(${scheduleId}) started`,
    });

    const [schedule] = await scheduleDB.getOneSchedule(scheduleId);
    if (!schedule) {
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} not found`,
      });
      return;
    }

    const needsUnlock =
      schedule.type === ScheduleType.AGENT ||
      (schedule.listJob || []).some((job) => job.hasEncryptKey);
    if (needsUnlock && !masterPasswordManager.isMasterPasswordSet()) {
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} skipped — app is locked`,
      });
      return;
    }

    if (!schedule.isActive) {
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} skipped — isActive=${schedule.isActive}`,
      });
      return;
    }
    if (
      schedule.type !== ScheduleType.AGENT &&
      schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT &&
      schedule.isCompleted
    ) {
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} skipped — already completed`,
      });
      return;
    }
    if (!bypassPause && schedule.isPaused) {
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} skipped — isPaused=${schedule.isPaused}`,
      });
      return;
    }

    if (this.runningScheduleIds.size >= MAX_CONCURRENT_RUNS) {
      await appLogDB.createAppLog({
        logType: AppLogType.SCHEDULE,
        scheduleId,
        status: AgentScheduleStatus.SKIPPED,
        action: ScheduleType.AGENT,
        errorMessage: `Skipped: concurrency limit (${MAX_CONCURRENT_RUNS}) reached`,
        startedAt: Date.now(),
        finishedAt: Date.now(),
      });
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} skipped — concurrency limit reached`,
      });
      return;
    }

    const jobs: IJob[] = schedule.listJob || [];

    if (jobs.length === 0) {
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} has no jobs — nothing to execute`,
      });
      return;
    }

    const runStartedAt = isResume ? schedule.lastStartedAt || 0 : Date.now();

    let latestJobLogInRun = new Map<number, IAppLog>();
    if (isResume) {
      const [resumeLogMap, resumeLogErr] = await appLogDB.getLatestJobLogsInRun(
        scheduleId,
        runStartedAt,
      );
      if (resumeLogErr) {
        logEveryWhere({
          message: `AgentJobScheduler: schedule ${scheduleId} resume aborted — could not load run history: ${resumeLogErr.message}`,
        });
        return;
      }
      latestJobLogInRun = resumeLogMap || new Map();
    }

    if (this.runningScheduleIds.has(scheduleId)) {
      await appLogDB.createAppLog({
        logType: AppLogType.SCHEDULE,
        scheduleId,
        status: AgentScheduleStatus.SKIPPED,
        action: ScheduleType.AGENT,
        errorMessage: "Skipped: previous run of this schedule is still running",
        startedAt: Date.now(),
        finishedAt: Date.now(),
      });
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} skipped — previous run still running`,
      });
      return;
    }
    if (this.runningScheduleIds.size >= MAX_CONCURRENT_RUNS) {
      await appLogDB.createAppLog({
        logType: AppLogType.SCHEDULE,
        scheduleId,
        status: AgentScheduleStatus.SKIPPED,
        action: ScheduleType.AGENT,
        errorMessage: `Skipped: concurrency limit (${MAX_CONCURRENT_RUNS}) reached`,
        startedAt: Date.now(),
        finishedAt: Date.now(),
      });
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} skipped — concurrency limit reached`,
      });
      return;
    }

    logEveryWhere({
      message: `AgentJobScheduler: schedule ${scheduleId} executing ${jobs.length} job(s)`,
    });

    this.runningScheduleIds.add(scheduleId);
    const session = new HandoffSession();
    try {
      if (!isResume) {
        await scheduleDB.setLastStartedAt(scheduleId, runStartedAt);
      }
      await scheduleDB.setIsRunning(scheduleId, true);

      const getJobRunState = (
        job: IJob,
      ): "done" | "retrying" | "interrupted" | "error" | "pending" => {
        const log = latestJobLogInRun.get(job.id || 0);
        if (!log) {
          return "pending";
        }
        if (log.status === AgentScheduleStatus.SUCCESS) {
          return "done";
        }
        if (job.type === JobType.WORKFLOW) {
          return "pending";
        }
        if (log.status === AgentScheduleStatus.RETRYING) {
          return "retrying";
        }
        if (log.status === AgentScheduleStatus.INTERRUPTED) {
          return "interrupted";
        }
        // Retries already exhausted (and the failure already notified) before the crash —
        // restore that outcome instead of re-running with a fresh retry budget.
        if (log.status === AgentScheduleStatus.ERROR) {
          return "error";
        }
        return "pending";
      };

      await runScheduleJobs({
        scheduleId,
        jobs,
        session,
        shouldSkipJob: (job) => isResume && getJobRunState(job) !== "pending",
        getResultOfSkippedJob: async (job) => {
          const state = getJobRunState(job);
          if (state === "done") {
            const log = await appLogDB.getLatestScheduleJobLog(
              scheduleId,
              job.id!,
            );
            return { status: AgentScheduleStatus.SUCCESS, log };
          }
          if (state === "retrying") {
            return { status: AgentScheduleStatus.RETRYING };
          }
          if (state === "error") {
            return {
              status: AgentScheduleStatus.ERROR,
              log: latestJobLogInRun.get(job.id || 0) || null,
            };
          }
          await notifyScheduleFailure(
            schedule,
            job,
            "Interrupted: app restarted while job was running",
          );
          return { status: AgentScheduleStatus.ERROR };
        },
        getLostOutputNames: async (job) => {
          const [finishedWorkflow] = await workflowDB.getOneWorkflow(
            job.workflowId!,
          );
          return getOutputConfigsFromWorkflowData(finishedWorkflow?.data).map(
            (output) => output.name,
          );
        },
        runWorkflowJob: async (job, context) => {
          logEveryWhere({
            message: `AgentJobScheduler: running job ${job.id} (type=${job.type}) for schedule ${scheduleId}`,
          });
          return runWorkflowJob(job, context, {
            scheduleId,
            scheduleName: schedule.name,
            // reset on a fresh fire, not on a resume
            shouldResetRound: !isResume,
            onError: (failedJob, errorMessage) =>
              notifyScheduleFailure(schedule, failedJob, errorMessage),
          });
        },
        runAgentJob: async (job, context) => {
          logEveryWhere({
            message: `AgentJobScheduler: running job ${job.id} (type=${job.type}) for schedule ${scheduleId}`,
          });
          const log = await runAgentJob(
            schedule,
            job,
            this.getPreviousLog(context.previousResult),
            workflowOutputStore
              .toText(scheduleId)
              .slice(0, MAX_OUTPUT_TEXT_FOR_AGENT),
          );
          return toJobRunResult(log);
        },
        onJobSkipped: async (job) => {
          await appLogDB.createAppLog({
            logType: AppLogType.SCHEDULE,
            scheduleId,
            jobId: job.id,
            action: JobType.WORKFLOW,
            status: AgentScheduleStatus.SKIPPED,
            errorMessage: "Condition evaluated to skip",
            startedAt: Date.now(),
            finishedAt: Date.now(),
          });
        },
        onJobSucceeded: async (job) => {
          await JobModel.update(
            { isCompleted: true, lastEndTime: Date.now() },
            { where: { id: job.id } },
          );
        },
      });
    } finally {
      try {
        await session.destroy();
      } finally {
        this.runningScheduleIds.delete(scheduleId);
        await scheduleDB.setIsRunning(scheduleId, false, Date.now());
        if (
          schedule.type !== ScheduleType.AGENT &&
          schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT
        ) {
          await scheduleDB.updateSchedule({
            id: scheduleId,
            isCompleted: true,
          });
          this.unregister(scheduleId);
        }
      }
      logEveryWhere({
        message: `AgentJobScheduler: schedule ${scheduleId} finished`,
      });
    }
  };

  onUnlock = async (): Promise<void> => {
    try {
      const [schedules] = await scheduleDB.getCronDrivenSchedulesToRegister();
      if (!schedules) {
        return;
      }
      for (const schedule of schedules) {
        this.register(schedule);
      }
      startAgentRetryPoller();
      logEveryWhere({
        message: `AgentJobScheduler.onUnlock(): re-registered ${schedules.length} schedule(s)`,
      });
    } catch (err: any) {
      logEveryWhere({
        message: `AgentJobScheduler.onUnlock() error: ${err?.message}`,
      });
    }
  };

  pause = async (scheduleId: number): Promise<void> => {
    await scheduleDB.updateSchedule({ id: scheduleId, isPaused: true });
  };

  resume = async (scheduleId: number): Promise<void> => {
    await scheduleDB.updateSchedule({ id: scheduleId, isPaused: false });
  };

  getRunningScheduleIds = (): number[] => {
    return Array.from(this.runningScheduleIds);
  };

  stopAll = (): void => {
    for (const task of this.tasks.values()) {
      task.stop();
    }
    this.tasks.clear();
    stopAgentRetryPoller();
  };
}

const agentJobScheduler = new AgentJobScheduler();
export { agentJobScheduler };
