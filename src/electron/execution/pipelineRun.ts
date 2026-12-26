import { pipelineDB } from "@/electron/database/pipeline";
import { workflowOutputStore } from "@/electron/simulator/workflow/output";
import { runManager } from "@/electron/simulator/workflow/runManager";
import { HandoffSession } from "@/electron/simulator/workflow/handoffSession";
import { agentSupervisor } from "@/electron/service/agentSupervisor";
import { executionHistoryService } from "@/electron/service/executionHistoryService";
import { logEveryWhere } from "@/electron/service/util";
import { runJobs } from "@/electron/execution/stepExecutor";
import { runWorkflowStep } from "@/electron/execution/workflowJobRunner";
import {
  runAgentStep,
  scheduledAgentRunKey,
} from "@/electron/execution/agentJobRunner";
import { notifyStepFailure } from "@/electron/execution/util";
import type { IPipelineStep } from "@/electron/type";
import {
  AgentStopReason,
  PipelineExecutionTrigger,
  StepType,
} from "@/electron/type";

const MAX_OUTPUT_TEXT_FOR_AGENT = 10_000;

export type IPipelineRunInput = {
  pipelineId: number;
  campaignId: number;
  encryptKey?: string;
  triggerType: PipelineExecutionTrigger;
  // only when the pipeline is a step of a schedule
  scheduleId?: number;
  scheduleName?: string;
  scheduleStepId?: number;
};

export type IPipelineProgress = {
  stepIndex: number;
  totalSteps: number;
  currentStepId?: number;
};

// One run of a pipeline: runs its jobs one after another. It is never used again
export class PipelineRun {
  readonly pipelineId: number;
  progress: IPipelineProgress | null = null;
  private input: IPipelineRunInput;
  private isCancelled = false; // the user pressed Stop
  private pipelineExecutionId = 0; // 0 while the pipeline is still loading
  private session = new HandoffSession();

  constructor(input: IPipelineRunInput) {
    this.input = input;
    this.pipelineId = input.pipelineId;
  }

  // ends when the last job ended, or after Stop
  start = async (): Promise<void> => {
    const { pipelineId, campaignId, triggerType, scheduleId, scheduleStepId } =
      this.input;
    const executionInput = {
      pipelineId,
      campaignId: campaignId || undefined,
      triggerType,
      scheduleId,
      scheduleStepId,
    };

    const [pipeline] = await pipelineDB.getOnePipeline(pipelineId);
    if (!pipeline) {
      await executionHistoryService.skipExecution(
        executionInput,
        "Pipeline not found",
      );
      return;
    }
    const listJob: IPipelineStep[] = (pipeline.listStep || [])
      .filter((job) => job.isEnabled !== false)
      .map((job) => ({ ...job, campaignId })); // steps carry no campaignId of their own — supplied at run time
    if (listJob.length === 0) {
      await executionHistoryService.skipExecution(
        executionInput,
        "Pipeline has no enabled steps",
      );
      return;
    }

    logEveryWhere({
      message: `PipelineRun: pipeline ${pipelineId} executing ${listJob.length} step(s) on campaign ${campaignId}`,
    });
    let errorMessage: string | undefined;
    try {
      const execution =
        await executionHistoryService.startExecution(executionInput);
      if (!execution?.id) {
        throw new Error("Failed to record the pipeline execution");
      }
      this.pipelineExecutionId = execution.id;
      await pipelineDB.setLastStartedAt(pipelineId, Date.now());
      await pipelineDB.setIsRunning(pipelineId, true);
      await this.runAllJobs(
        listJob,
        this.input.scheduleName || pipeline.name || "",
      );
    } catch (err: any) {
      errorMessage = err?.message || "Pipeline run failed";
      throw err;
    } finally {
      await this.finish(errorMessage);
    }
  };

  // the job that works now is stopped, the next ones do not start
  stop = async (): Promise<void> => {
    this.isCancelled = true;
    if (!this.pipelineExecutionId) {
      return; // still loading: isCancelled is checked before the first job starts
    }
    agentSupervisor.stopByKey(
      scheduledAgentRunKey(this.pipelineExecutionId),
      AgentStopReason.USER,
    );
    await runManager.stopWhere(
      (running) => running.pipelineExecutionId === this.pipelineExecutionId,
    );
  };

  private runAllJobs = async (
    listJob: IPipelineStep[],
    runName: string,
  ): Promise<void> => {
    const { pipelineExecutionId } = this;
    const { pipelineId, campaignId, encryptKey, scheduleId } = this.input;
    const logJob = (job: IPipelineStep) => {
      logEveryWhere({
        message: `PipelineRun: running job ${job.id} (type=${job.type}) for pipeline ${pipelineId}`,
      });
    };

    await runJobs({
      outputScopeId: pipelineExecutionId,
      jobs: listJob,
      session: this.session,
      shouldCancel: () => this.isCancelled,
      onStepStart: (job, stepIndex, totalSteps) => {
        this.progress = { stepIndex, totalSteps, currentStepId: job.id };
      },
      runWorkflowStep: async (job, context) => {
        logJob(job);
        return runWorkflowStep(job, context, {
          pipelineExecutionId,
          scheduleId,
          scheduleName: runName,
          encryptKeyOverride: encryptKey,
          isCancelled: () => this.isCancelled,
          onError: (failedStep, failureMessage) =>
            notifyStepFailure(runName, failedStep, failureMessage),
        });
      },
      runAgentStep: async (job, context) => {
        logJob(job);
        const previousOutputs = workflowOutputStore
          .toText(pipelineExecutionId)
          .slice(0, MAX_OUTPUT_TEXT_FOR_AGENT);
        return runAgentStep(
          pipelineExecutionId,
          runName,
          job,
          context.previousResult,
          previousOutputs,
          encryptKey,
        );
      },
      onStepSkipped: async (job) => {
        await executionHistoryService.skipStep(
          pipelineExecutionId,
          {
            pipelineStepId: job.id,
            stepType: StepType.WORKFLOW,
            workflowId: job.workflowId || undefined,
            campaignId: campaignId || undefined,
          },
          "Condition evaluated to skip",
        );
      },
    });
  };

  // every part runs, also when the one before it failed. Else browsers could stay open
  private finish = async (errorMessage?: string): Promise<void> => {
    try {
      if (this.pipelineExecutionId) {
        await executionHistoryService.finishExecution(
          this.pipelineExecutionId,
          { isCancelled: this.isCancelled, errorMessage },
        );
      }
    } finally {
      try {
        await this.session.destroy();
      } finally {
        await pipelineDB.setIsRunning(this.pipelineId, false);
      }
    }
    logEveryWhere({
      message: `PipelineRun: pipeline ${this.pipelineId} finished`,
    });
  };
}
