import _ from "lodash";
import { MESSAGE } from "@/electron/constant";
import { sendToRenderer } from "@/electron/main";
import { IRunningWorkflow, IWorkflowOutputs } from "@/electron/type";
import {
  getAppLimits,
  onAppLimitsChanged,
} from "@/electron/service/limit/appLimits";
import { ISlot, SlotPool } from "@/electron/service/limit/slotPool";
import { browserSlotPool } from "@/electron/simulator/browserSlotPool";
import { IRunInput } from "./common";
import { Workflow } from "./workflow";

const RUN_QUEUE = "RUN_QUEUE";
const SEND_LIST_INTERVAL_MS = 300;

export interface IStartedRun {
  run: Workflow;
  isWaiting: boolean; // there was no room, so it waits in the queue
  // settles when the run ended or was stopped
  finished: Promise<IWorkflowOutputs | null>;
}

/**
 * Starts, stops and lists runs. Every run is a new Workflow with its own id, it is never used again.
 * start() -> waits until no other run works on its campaign
 *         -> waits for a free place ("Max concurrent workflows")
 *         -> works -> gives both back
 * Active runs are in mapRun, the last ended one of each workflow + campaign is in mapLastRun.
 * It does not write the history or check for duplicates: runCoordinator does that before start()
 */
export class RunManager {
  // runId -> run that works now or waits in the queue
  private mapRun: Map<string, Workflow> = new Map();
  // the last ended run of each workflow + campaign, so the UI can still show its result
  private mapLastRun: Map<string, Workflow> = new Map();
  // the queue is only in memory
  private runPool = new SlotPool(() => getAppLimits().maxConcurrentWorkflows);

  // campaignId -> pool with one place, so only one run works on a campaign
  private mapCampaignPool: Map<number, SlotPool> = new Map();

  constructor() {
    onAppLimitsChanged(this.runPool.refresh);
  }

  /**
   * One run at a time per campaign, because all runs share the round of a profile.
   * Example: A finished profile 7 (round 1). B starts and sets all rounds back to 0.
   * If A still worked, it would take profile 7 again and send its transactions twice
   */
  private getCampaignPool = (campaignId: number): SlotPool => {
    const existingPool = this.mapCampaignPool.get(campaignId);
    if (existingPool) {
      return existingPool;
    }
    const pool = new SlotPool(() => 1);
    this.mapCampaignPool.set(campaignId, pool);
    return pool;
  };

  private getPairKey = (workflowId: number, campaignId: number): string => {
    return `${workflowId}_${campaignId}`;
  };

  // the run may have to wait for its turn
  start = (input: IRunInput): IStartedRun => {
    // asked before the start: a new run needs a moment to take its place, also when there is room
    const isWaiting = !this.hasRoomFor(input.campaignId);
    const run = new Workflow(input, this.onRunChanged);
    this.mapRun.set(run.runId, run);
    const finished = this.runInTurn(run, Boolean(input.isManual));
    // a run needs a moment to take its place. Sent now, it would show "Waiting in queue"
    setImmediate(this.sendListToUI);
    return { run, isWaiting, finished };
  };

  private hasRoomFor = (campaignId: number): boolean => {
    const isCampaignFree =
      !campaignId || this.getCampaignPool(campaignId).isFree();
    return isCampaignFree && this.runPool.isFree();
  };

  private runInTurn = async (
    run: Workflow,
    isManual: boolean,
  ): Promise<IWorkflowOutputs | null> => {
    const queueInput = {
      ownerId: RUN_QUEUE,
      isFirst: isManual,
      signal: run.stopSignal,
    };
    let campaignSlot: ISlot | null = null; // no other run works on this campaign
    let runSlot: ISlot | null = null; // a place of "Max concurrent workflows"
    try {
      // the campaign first: a run that waits for it must not take a place away from other runs
      if (run.campaignId) {
        const campaignPool = this.getCampaignPool(run.campaignId);
        campaignSlot = await campaignPool.acquire(queueInput);
      }
      runSlot = await this.runPool.acquire(queueInput);
      return run.isActive ? await run.runWorkflow() : null;
    } catch (err: any) {
      if (!run.workingSince) {
        return null; // stopped while it waited
      }
      throw err;
    } finally {
      runSlot?.release();
      campaignSlot?.release();
      browserSlotPool.removeOwner(run.runId);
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

  // many runs can start or end at the same moment
  private sendListToUI = _.throttle(() => {
    sendToRenderer(MESSAGE.GET_LIST_RUNNING_WORKFLOW_RES, {
      data: this.list(),
    });
  }, SEND_LIST_INTERVAL_MS);
}

export const runManager = new RunManager();
