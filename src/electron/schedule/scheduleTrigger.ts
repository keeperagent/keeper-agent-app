import cron from "node-cron";
import { scheduleDB } from "@/electron/database/schedule";
import { pipelineDB } from "@/electron/database/pipeline";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { executionHistoryService } from "@/electron/service/executionHistoryService";
import { agentTaskExecutionService } from "@/electron/service/agentTaskExecutionService";
import { logEveryWhere, sleep } from "@/electron/service/util";
import {
  startScheduleMaintenance,
  getPreference,
} from "@/electron/schedule/scheduleMaintenance";
import { toCronExpr, shouldRunToday } from "@/electron/schedule/util";
import {
  runCoordinator,
  setScheduleTriggerUnregister,
} from "@/electron/execution/runCoordinator";
import { removeAllTempProfile } from "@/electron/simulator/util";
import { SCHEDULE_REPEAT } from "@/electron/constant";
import type { ISchedule } from "@/electron/type";

const POLL_SCHEDULE_IDLE_MS = 60_000;
const POLL_SCHEDULE_TRIGGERED_MS = 1_000;

class ScheduleTrigger {
  private tasks = new Map<number, cron.ScheduledTask>();

  init = async (): Promise<void> => {
    try {
      await executionHistoryService.recoverOnStartup();
      await agentTaskExecutionService.recoverOnStartup();
      // a run cut off by a crash counts as failed and never continues by itself
      await scheduleDB.resetRunning();
      await pipelineDB.resetRunning();
      await campaignProfileDB.resetRunning();
      await removeAllTempProfile();
      await startScheduleMaintenance();

      const [schedules] = await scheduleDB.getCronDrivenSchedulesToRegister();
      if (schedules) {
        for (const schedule of schedules) {
          try {
            this.register(schedule);
          } catch (err: any) {
            logEveryWhere({
              message: `ScheduleTrigger.init(): failed to register schedule ${schedule.id}: ${err?.message}`,
            });
          }
        }
        logEveryWhere({
          message: `ScheduleTrigger: initialized ${schedules.length} schedule(s)`,
        });
      }

      this.startManyTimesPerDayPoller();
    } catch (err: any) {
      logEveryWhere({
        message: `ScheduleTrigger.init() error: ${err?.message}`,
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

      const triggered = await this.triggerNextPolledSchedule();
      await sleep(
        triggered ? POLL_SCHEDULE_TRIGGERED_MS : POLL_SCHEDULE_IDLE_MS,
      );
    }
  };

  // Finds one schedule that should run now, and starts it. Returns false when there is none
  private triggerNextPolledSchedule = async (): Promise<boolean> => {
    const listBlockedId: number[] = [];
    while (true) {
      const [schedule] =
        await scheduleDB.getScheduleToRunMultipleTimesPerDay(listBlockedId);
      const scheduleId = schedule?.id;
      if (!scheduleId) {
        return false;
      }

      const { canStart } = await runCoordinator.canStartNow(scheduleId);
      if (!canStart) {
        listBlockedId.push(scheduleId);
        continue;
      }

      // runSchedule marks the schedule as running, and always clears the mark when it ends
      runCoordinator.runSchedule(scheduleId, false).catch((err: any) => {
        logEveryWhere({
          message: `ScheduleTrigger: trigger error for schedule ${scheduleId}: ${err?.message}`,
        });
      });
      return true;
    }
  };

  register = (schedule: ISchedule): void => {
    if (!schedule.id) {
      return;
    }
    if (
      !schedule.cronExpr &&
      schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT &&
      schedule.isCompleted
    ) {
      return;
    }
    // an explicit cronExpr fires directly; otherwise one is derived from repeat + startTime
    const cronExpr = schedule.cronExpr || toCronExpr(schedule);
    if (!cronExpr) {
      return;
    }
    if (this.tasks.has(schedule.id)) {
      this.unregister(schedule.id);
    }
    if (!cron.validate(cronExpr)) {
      logEveryWhere({
        message: `ScheduleTrigger: invalid cronExpr "${cronExpr}" for schedule ${schedule.id}`,
      });
      return;
    }

    const isDailyWorkflowTrigger =
      !schedule.cronExpr && schedule.repeat !== SCHEDULE_REPEAT.NO_REPEAT;
    const isOneTimeTrigger =
      !schedule.cronExpr && schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT;

    const task = cron.schedule(cronExpr, () => {
      if (isDailyWorkflowTrigger && !shouldRunToday(schedule.repeat)) {
        return;
      }
      if (isOneTimeTrigger && Date.now() < (schedule.startTime || 0)) {
        return;
      }
      runCoordinator.runSchedule(schedule.id!).catch((err) => {
        logEveryWhere({
          message: `ScheduleTrigger: cron fire error for schedule ${schedule.id}: ${err?.message}`,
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

  onUnlock = async (): Promise<void> => {
    try {
      const [schedules] = await scheduleDB.getCronDrivenSchedulesToRegister();
      if (!schedules) {
        return;
      }
      for (const schedule of schedules) {
        this.register(schedule);
      }
      logEveryWhere({
        message: `ScheduleTrigger.onUnlock(): re-registered ${schedules.length} schedule(s)`,
      });
    } catch (err: any) {
      logEveryWhere({
        message: `ScheduleTrigger.onUnlock() error: ${err?.message}`,
      });
    }
  };

  pause = async (scheduleId: number): Promise<void> => {
    await scheduleDB.updateSchedule({ id: scheduleId, isPaused: true });
  };

  resume = async (scheduleId: number): Promise<void> => {
    await scheduleDB.updateSchedule({ id: scheduleId, isPaused: false });
  };

  stopAll = (): void => {
    for (const task of this.tasks.values()) {
      task.stop();
    }
    this.tasks.clear();
  };
}

export const scheduleTrigger = new ScheduleTrigger();
setScheduleTriggerUnregister(scheduleTrigger.unregister);
