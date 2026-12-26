import _ from "lodash";
import { MESSAGE } from "@/electron/constant";
import { sendToRenderer } from "@/electron/main";
import {
  IRunCapacity,
  IRunningWorkflow,
  IWorkflowOutputs,
} from "@/electron/type";
import {
  getAppLimits,
  onAppLimitsChanged,
} from "@/electron/service/limit/appLimits";
import { SlotPool } from "@/electron/service/limit/slotPool";
import { browserPool } from "@/electron/simulator/browserPool";
import { IRunInput } from "./common";
import { Workflow } from "./workflow";

const RUN_QUEUE = "RUN_QUEUE";
const SEND_LIST_INTERVAL_MS = 300;

export interface IStartedRun {
  run: Workflow;
  // settles when the run ended or was stopped
  finished: Promise<IWorkflowOutputs | null>;
}

// Starts, stops and lists runs. Every run is a new Workflow with its own id, it is never used again.
// start() -> waits for a free place ("Max concurrent workflows") -> works -> gives the place back.
// Active runs are in mapRun, the last ended one of each workflow + campaign is in mapLastRun.
// It does not write the history or check for duplicates: runCoordinator does that before start()
export class RunManager {
  // runId -> run that works now or waits in the queue
  private mapRun: Map<string, Workflow> = new Map();
  // the last ended run of each workflow + campaign, so the UI can still show its result
  private mapLastRun: Map<string, Workflow> = new Map();
  // the queue is only in memory
  private runPool = new SlotPool(() => getAppLimits().maxConcurrentWorkflows);

  constructor() {
    onAppLimitsChanged(this.runPool.refresh);
    this.runPool.onChange(() => this.sendListToUI());
    browserPool.onChange(() => this.sendListToUI());
  }

  private getPairKey = (workflowId: number, campaignId: number): string => {
    return `${workflowId}_${campaignId}`;
  };

  // the run may have to wait for its turn
  start = (input: IRunInput): IStartedRun => {
    const run = new Workflow(input, this.onRunChanged);
    this.mapRun.set(run.runId, run);
    const finished = this.runInTurn(run, Boolean(input.isManual));
    this.sendListToUI();
    return { run, finished };
  };

  private runInTurn = async (
    run: Workflow,
    isManual: boolean,
  ): Promise<IWorkflowOutputs | null> => {
    const slot = await this.runPool
      .acquire({
        ownerId: RUN_QUEUE,
        isFirst: isManual,
        signal: run.stopSignal,
      })
      .catch(() => null);
    if (!slot) {
      return null; // stopped while it waited
    }

    try {
      return run.isActive ? await run.runWorkflow() : null;
    } finally {
      slot.release();
      browserPool.removeOwner(run.runId);
    }
  };

  stop = async (runId: string): Promise<void> => {
    await this.mapRun.get(runId)?.stopWorkflow();
  };

  // stops every run that matches, and returns how many there were
  stopWhere = async (
    shouldStop: (running: IRunningWorkflow) => boolean,
  ): Promise<number> => {
    const listRunning = this.list().filter(shouldStop);
    await Promise.all(listRunning.map((running) => this.stop(running.runId)));
    return listRunning.length;
  };

  stopAll = async (): Promise<void> => {
    await this.stopWhere(() => true);
  };

  list = (): IRunningWorkflow[] => {
    return [...this.mapRun.values()].map((run) => run.getInfo());
  };

  getCapacity = (): IRunCapacity => {
    const { maxBrowsers, maxConcurrentWorkflows } = getAppLimits();
    return {
      usedBrowserCount: browserPool.getUsedCount(),
      maxBrowsers,
      maxConcurrentWorkflows,
    };
  };

  get = (runId: string): Workflow | undefined => {
    return this.mapRun.get(runId);
  };

  // the run that works or waits now on this workflow + campaign
  find = (
    workflowId: number = 0,
    campaignId: number = 0,
  ): Workflow | undefined => {
    return [...this.mapRun.values()].find(
      (run) => run.workflowId === workflowId && run.campaignId === campaignId,
    );
  };

  // same as find(), or the last ended run when nothing works now
  findLatest = (
    workflowId: number = 0,
    campaignId: number = 0,
  ): Workflow | undefined => {
    const pairKey = this.getPairKey(workflowId, campaignId);
    return this.find(workflowId, campaignId) || this.mapLastRun.get(pairKey);
  };

  // running ones first
  listLatest = (): Workflow[] => {
    return [...this.mapRun.values(), ...this.mapLastRun.values()];
  };

  private onRunChanged = (run: Workflow) => {
    if (!run.isActive) {
      this.mapRun.delete(run.runId);
      // stopped in the queue: it has no result, so keep the last real one
      if (run.workingSince) {
        const pairKey = this.getPairKey(run.workflowId, run.campaignId);
        this.mapLastRun.set(pairKey, run);
      }
    }
    this.sendListToUI();
  };

  // many profiles can start and stop to wait at the same moment
  private sendListToUI = _.throttle(() => {
    sendToRenderer(MESSAGE.GET_LIST_RUNNING_WORKFLOW_RES, {
      data: this.list(),
      runCapacity: this.getCapacity(),
    });
  }, SEND_LIST_INTERVAL_MS);
}

export const runManager = new RunManager();
