import { masterPasswordManager } from "@/electron/service/masterPassword";
import { scheduleDB } from "@/electron/database/schedule";
import { pipelineDB } from "@/electron/database/pipeline";
import { workflowDB } from "@/electron/database/workflow";
import { licenseService } from "@/electron/service/licenseService";
import { logEveryWhere } from "@/electron/service/util";
import {
  executionHistoryService,
  type IFinishExecutionInput,
  type IStartExecutionInput,
} from "@/electron/service/executionHistoryService";
import {
  IStartedRun,
  runManager,
} from "@/electron/simulator/workflow/runManager";
import { IRunInput } from "@/electron/simulator/workflow/common";
import { sleep } from "@/electron/simulator/util";
import {
  IPipelineProgress,
  IPipelineRunInput,
  PipelineRun,
} from "@/electron/execution/pipelineRun";
import { getAllFailedMessage } from "@/electron/execution/workflowJobRunner";
import { getPreference } from "@/electron/schedule/scheduleMaintenance";
import { RESPONSE_CODE, SCHEDULE_REPEAT } from "@/electron/constant";
import type { ISchedule, IScheduleStep, IPipelineStep } from "@/electron/type";
import {
  ScheduleStepTargetType,
  StepType,
  PipelineExecutionTrigger,
} from "@/electron/type";

const SCHEDULE_IS_RUNNING = "Previous run of this schedule is still running";
const WORKFLOW_IS_RUNNING = "This workflow is already running on this campaign";
const PIPELINE_IS_RUNNING = "This pipeline is already running on this campaign";
const APP_IS_LOCKED = "App is locked";
const LIST_SKIP_REASON_IN_HISTORY = [SCHEDULE_IS_RUNNING, APP_IS_LOCKED];

// a stopped run still has to save how it ended
const WAIT_STOP_INTERVAL_MS = 200;
const MAX_WAIT_STOP_COUNT = 50; // 10 seconds

export type IStartWorkflowResult = {
  runId?: string;
  code: string;
  reason?: string;
  isWaiting?: boolean; // in the queue: another run works on its campaign, or "Max concurrent workflows" is reached
};

type ICanStart = { canStart: boolean; reason?: string };
type IStartResult = { started: boolean; reason?: string };

/**
 * Agents always need the master password. A workflow step needs it only when an encrypt key
 * is saved in the step, because that key is stored encrypted with the master password.
 * Wallets that are not encrypted have no key, so they also run while the app is locked
 */
const checkNeedUnlock = (listStep: IPipelineStep[]): boolean => {
  return listStep.some(
    (step) => step.type === StepType.AGENT || step.hasEncryptKey,
  );
};

const isOneTimeSchedule = (schedule: ISchedule): boolean => {
  return !schedule.cronExpr && schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT;
};

const getEnabledSteps = (schedule: ISchedule): IScheduleStep[] => {
  return (schedule.listStep || []).filter(
    (scheduleStep) => scheduleStep.isEnabled !== false,
  );
};

// Starts everything that can run: schedules, pipelines, and single workflows from the "Run" button
class RunCoordinator {
  // schedules and single workflows that run now
  private runningRunKeys = new Set<string>();
  // pipelineRunKey -> pipeline that runs now
  private mapPipelineRun: Map<string, PipelineRun> = new Map();

  private scheduleRunKey = (scheduleId: number): string =>
    `schedule:${scheduleId}`;
  private workflowRunKey = (workflowId: number, campaignId: number): string =>
    `workflow:${workflowId}:${campaignId}`;
  private pipelineRunKey = (pipelineId: number, campaignId: number): string =>
    `pipeline:${pipelineId}:${campaignId}`;

  // Marks a run as running, or returns false when it already runs.
  private markAsRunning = (runKey: string): boolean => {
    if (this.runningRunKeys.has(runKey)) {
      return false;
    }
    this.runningRunKeys.add(runKey);
    return true;
  };

  private markWorkflowAsRunning = (
    workflowId: number,
    campaignId: number,
  ): boolean => {
    return (
      !runManager.find(workflowId, campaignId) &&
      this.markAsRunning(this.workflowRunKey(workflowId, campaignId))
    );
  };

  // starts one workflow, and saves in the history that it started and how it ended
  private startRunWithHistory = async (
    input: IRunInput,
    executionInput: IStartExecutionInput,
  ): Promise<IStartedRun> => {
    const execution =
      await executionHistoryService.startExecution(executionInput);
    const pipelineExecutionId = execution?.id || 0;
    const { run, isWaiting, finished } = runManager.start({
      ...input,
      pipelineExecutionId,
    });

    const finishExecution = async (result: IFinishExecutionInput) => {
      if (pipelineExecutionId) {
        const { total, success } = run.getProfileCount();
        await executionHistoryService.finishExecution(pipelineExecutionId, {
          ...result,
          profileTotal: total,
          profileSuccess: success,
        });
      }
    };
    const recorded = finished.then(
      async (outputs) => {
        await finishExecution({
          isCancelled: run.isInterrupted,
          errorMessage: getAllFailedMessage(run.getProfileCount()),
        });
        return outputs;
      },
      async (err: any) => {
        await finishExecution({
          errorMessage: err?.message || "Workflow run failed",
        });
        throw err;
      },
    );
    return { run, isWaiting, finished: recorded };
  };

  // Starts one workflow for the "Run" button or for an agent
  startWorkflowManually = async (
    input: IRunInput,
  ): Promise<IStartWorkflowResult> => {
    const { workflowId, campaignId } = input;
    if (!this.markWorkflowAsRunning(workflowId, campaignId)) {
      return {
        code: RESPONSE_CODE.DUPLICATE_ERROR,
        reason: WORKFLOW_IS_RUNNING,
      };
    }

    const release = () => {
      this.runningRunKeys.delete(this.workflowRunKey(workflowId, campaignId));
    };
    try {
      const { run, isWaiting, finished } = await this.startRunWithHistory(
        { ...input, isManual: true },
        {
          workflowId,
          campaignId: campaignId || undefined,
          triggerType: PipelineExecutionTrigger.MANUAL,
        },
      );
      finished.then(release, release); // the error is already logged by the run
      return {
        code: RESPONSE_CODE.SUCCESS,
        runId: run.runId,
        isWaiting,
      };
    } catch (err: any) {
      release();
      throw err;
    }
  };

  // For Telegram: stops the run of this workflow + campaign that works now, then starts a new one
  restartWorkflowManually = async (
    input: IRunInput,
  ): Promise<IStartWorkflowResult> => {
    const { workflowId, campaignId } = input;
    await runManager.find(workflowId, campaignId)?.stopWorkflow();

    const runKey = this.workflowRunKey(workflowId, campaignId);
    let waitCount = 0;
    while (this.runningRunKeys.has(runKey) && waitCount < MAX_WAIT_STOP_COUNT) {
      await sleep(WAIT_STOP_INTERVAL_MS);
      waitCount += 1;
    }
    return this.startWorkflowManually(input);
  };

  // ends when the workflow ended, then the next step of the schedule starts
  private runWorkflowOfSchedule = async (
    scheduleStep: IScheduleStep,
    schedule: ISchedule,
  ): Promise<void> => {
    const workflowId = scheduleStep.targetId!;
    const campaignId = scheduleStep.campaignId || 0;
    const executionInput = {
      workflowId,
      campaignId: campaignId || undefined,
      triggerType: PipelineExecutionTrigger.SCHEDULE,
      scheduleId: schedule.id,
      scheduleStepId: scheduleStep.id,
    };
    if (!this.markWorkflowAsRunning(workflowId, campaignId)) {
      await executionHistoryService.skipExecution(
        executionInput,
        WORKFLOW_IS_RUNNING,
      );
      return;
    }

    try {
      const [workflow] = await workflowDB.getOneWorkflow(workflowId);
      if (!workflow) {
        await executionHistoryService.skipExecution(
          executionInput,
          "Workflow not found",
        );
        return;
      }
      if (licenseService.isFreeTier) {
        await executionHistoryService.skipExecution(
          executionInput,
          "Free tier job limit exceeded",
        );
        return;
      }

      const { finished } = await this.startRunWithHistory(
        {
          workflowId,
          campaignId,
          shouldResetRound: Boolean(campaignId),
          scheduleId: schedule.id,
        },
        executionInput,
      );
      await finished;
    } finally {
      this.runningRunKeys.delete(this.workflowRunKey(workflowId, campaignId));
    }
  };

  private checkSchedule = async (
    scheduleId: number,
  ): Promise<{ schedule: ISchedule | null; reason?: string }> => {
    if (this.runningRunKeys.has(this.scheduleRunKey(scheduleId))) {
      return { schedule: null, reason: SCHEDULE_IS_RUNNING };
    }
    if (getPreference()?.isStopAllSchedule) {
      return { schedule: null, reason: "All schedules are currently stopped" };
    }

    const [schedule] = await scheduleDB.getOneSchedule(scheduleId);
    if (!schedule) {
      return { schedule: null, reason: "Schedule not found" };
    }
    if (!schedule.isActive) {
      return { schedule, reason: "Schedule is not active" };
    }
    if (isOneTimeSchedule(schedule) && schedule.isCompleted) {
      return { schedule, reason: "Schedule is already completed" };
    }

    const needsUnlock = (schedule.listStep || []).some(
      (scheduleStep) =>
        scheduleStep.targetType === ScheduleStepTargetType.PIPELINE &&
        checkNeedUnlock(scheduleStep.targetPipeline?.listStep || []),
    );
    if (needsUnlock && !masterPasswordManager.isMasterPasswordSet()) {
      return { schedule, reason: APP_IS_LOCKED };
    }
    if (getEnabledSteps(schedule).length === 0) {
      return { schedule, reason: "Schedule has no steps" };
    }
    return { schedule };
  };

  canStartNow = async (scheduleId: number): Promise<ICanStart> => {
    const { reason } = await this.checkSchedule(scheduleId);
    return { canStart: !reason, reason };
  };

  // "Run now" of the user or an agent. It also works for a paused schedule
  startScheduleNow = async (scheduleId: number): Promise<IStartResult> => {
    const { canStart, reason } = await this.canStartNow(scheduleId);
    if (!canStart) {
      return { started: false, reason };
    }

    this.runSchedule(scheduleId, true).catch((err: any) => {
      logEveryWhere({
        message: `RunCoordinator: startScheduleNow(${scheduleId}) error: ${err?.message}`,
      });
    });
    return { started: true };
  };

  // runs all steps of a schedule, one after another
  runSchedule = async (
    scheduleId: number,
    bypassPause = false,
  ): Promise<void> => {
    const runKey = this.scheduleRunKey(scheduleId);
    const { schedule, reason } = await this.checkSchedule(scheduleId);
    if (!schedule || reason) {
      await this.skipSchedule(scheduleId, reason);
      return;
    }
    if (schedule.isPaused && !bypassPause) {
      await this.skipSchedule(scheduleId, "Schedule is paused");
      return;
    }
    if (!this.markAsRunning(runKey)) {
      await this.skipSchedule(scheduleId, SCHEDULE_IS_RUNNING);
      return;
    }

    logEveryWhere({
      message: `RunCoordinator: schedule ${scheduleId} started`,
    });
    try {
      await scheduleDB.setLastStartedAt(scheduleId, Date.now());
      await scheduleDB.setIsRunning(scheduleId, true);
      await this.runStepsOfSchedule(schedule);
    } finally {
      this.runningRunKeys.delete(runKey);
      await scheduleDB.setIsRunning(scheduleId, false, Date.now());
      if (isOneTimeSchedule(schedule)) {
        await scheduleDB.updateSchedule({ id: scheduleId, isCompleted: true });
        scheduleTriggerUnregister(scheduleId);
      }
      logEveryWhere({
        message: `RunCoordinator: schedule ${scheduleId} finished`,
      });
    }
  };

  private skipSchedule = async (
    scheduleId: number,
    reason = "",
  ): Promise<void> => {
    if (LIST_SKIP_REASON_IN_HISTORY.includes(reason)) {
      await executionHistoryService.skipExecution(
        { triggerType: PipelineExecutionTrigger.SCHEDULE, scheduleId },
        reason,
      );
      return;
    }
    logEveryWhere({
      message: `RunCoordinator: schedule ${scheduleId} skipped — ${reason}`,
    });
  };

  // a step that fails does not stop the next ones
  private runStepsOfSchedule = async (schedule: ISchedule): Promise<void> => {
    for (const scheduleStep of getEnabledSteps(schedule)) {
      if (getPreference()?.isStopAllSchedule) {
        logEveryWhere({
          message: `RunCoordinator: schedule ${schedule.id} does not go on, all schedules were stopped`,
        });
        return;
      }
      if (!scheduleStep.targetId) {
        continue;
      }

      logEveryWhere({
        message: `RunCoordinator: schedule ${schedule.id} running step ${scheduleStep.id} (${scheduleStep.targetType} ${scheduleStep.targetId})`,
      });

      try {
        if (scheduleStep.targetType === ScheduleStepTargetType.PIPELINE) {
          await this.runPipelineOfSchedule(scheduleStep, schedule);
        } else if (
          scheduleStep.targetType === ScheduleStepTargetType.WORKFLOW
        ) {
          await this.runWorkflowOfSchedule(scheduleStep, schedule);
        }
      } catch (err: any) {
        logEveryWhere({
          message: `RunCoordinator: schedule ${schedule.id} step ${scheduleStep.id} failed: ${err?.message}`,
        });
      }
    }
  };

  getRunningScheduleIds = (): number[] => {
    const prefix = this.scheduleRunKey(0).slice(0, -1);
    return [...this.runningRunKeys]
      .filter((runKey) => runKey.startsWith(prefix))
      .map((runKey) => Number(runKey.slice(prefix.length)));
  };

  private startPipelineRun = (
    input: IPipelineRunInput,
  ): Promise<void> | null => {
    const runKey = this.pipelineRunKey(input.pipelineId, input.campaignId);
    if (this.mapPipelineRun.has(runKey)) {
      return null;
    }
    const pipelineRun = new PipelineRun(input);
    this.mapPipelineRun.set(runKey, pipelineRun);
    return pipelineRun.start().finally(() => {
      this.mapPipelineRun.delete(runKey);
    });
  };

  private listRunOfPipeline = (pipelineId: number): PipelineRun[] => {
    return [...this.mapPipelineRun.values()].filter(
      (pipelineRun) => pipelineRun.pipelineId === pipelineId,
    );
  };

  private canStartPipeline = async (
    pipelineId: number,
    campaignId: number,
  ): Promise<ICanStart> => {
    if (this.mapPipelineRun.has(this.pipelineRunKey(pipelineId, campaignId))) {
      return { canStart: false, reason: PIPELINE_IS_RUNNING };
    }
    // by hand, one pipeline runs on one campaign at a time
    if (this.listRunOfPipeline(pipelineId).length > 0) {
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
    const listEnabledStep = (pipeline.listStep || []).filter(
      (step) => step.isEnabled !== false,
    );
    if (listEnabledStep.length === 0) {
      return { canStart: false, reason: "Pipeline has no enabled steps" };
    }
    if (
      checkNeedUnlock(listEnabledStep) &&
      !masterPasswordManager.isMasterPasswordSet()
    ) {
      return { canStart: false, reason: APP_IS_LOCKED };
    }
    return { canStart: true };
  };

  // "Run" on a pipeline. It answers right away, the pipeline goes on in the background
  runPipeline = async (
    pipelineId: number,
    campaignId: number,
    encryptKey?: string,
    triggerType: PipelineExecutionTrigger = PipelineExecutionTrigger.MANUAL,
  ): Promise<IStartResult> => {
    const { canStart, reason } = await this.canStartPipeline(
      pipelineId,
      campaignId,
    );
    if (!canStart) {
      return { started: false, reason };
    }

    const finished = this.startPipelineRun({
      pipelineId,
      campaignId,
      encryptKey,
      triggerType,
    });
    if (!finished) {
      return { started: false, reason: PIPELINE_IS_RUNNING };
    }
    finished.catch((err: any) => {
      logEveryWhere({
        message: `RunCoordinator: runPipeline(${pipelineId}) error: ${err?.message}`,
      });
    });
    return { started: true };
  };

  // ends when the pipeline ended, then the next step of the schedule starts
  private runPipelineOfSchedule = async (
    scheduleStep: IScheduleStep,
    schedule: ISchedule,
  ): Promise<void> => {
    const pipelineId = scheduleStep.targetId!;
    const campaignId = scheduleStep.campaignId || 0;
    const finished = this.startPipelineRun({
      pipelineId,
      campaignId,
      triggerType: PipelineExecutionTrigger.SCHEDULE,
      scheduleId: schedule.id,
      scheduleName: schedule.name,
      scheduleStepId: scheduleStep.id,
    });
    if (!finished) {
      await executionHistoryService.skipExecution(
        {
          pipelineId,
          campaignId: campaignId || undefined,
          triggerType: PipelineExecutionTrigger.SCHEDULE,
          scheduleId: schedule.id,
          scheduleStepId: scheduleStep.id,
        },
        PIPELINE_IS_RUNNING,
      );
      return;
    }
    await finished;
  };

  stopPipeline = async (
    pipelineId: number,
    campaignId: number,
  ): Promise<void> => {
    const runKey = this.pipelineRunKey(pipelineId, campaignId);
    await this.mapPipelineRun.get(runKey)?.stop();
  };

  stopAllRunsOfPipeline = async (pipelineId: number): Promise<void> => {
    for (const pipelineRun of this.listRunOfPipeline(pipelineId)) {
      await pipelineRun.stop();
    }
  };

  getPipelineProgress = (
    pipelineId: number,
    campaignId: number,
  ): IPipelineProgress | null => {
    const runKey = this.pipelineRunKey(pipelineId, campaignId);
    return this.mapPipelineRun.get(runKey)?.progress || null;
  };
}

let scheduleTriggerUnregister: (scheduleId: number) => void = () => {};
export const setScheduleTriggerUnregister = (
  unregister: (scheduleId: number) => void,
): void => {
  scheduleTriggerUnregister = unregister;
};

export const runCoordinator = new RunCoordinator();
