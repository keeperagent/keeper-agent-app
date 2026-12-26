import { IFlowProfile } from "@/electron/type";
import { sendToRenderer } from "@/electron/main";
import { MESSAGE } from "@/electron/constant";

const SEND_TO_UI_INTERVAL_MS = 500;

// Keeps the state of one run: what every thread, profile and node does now. While the run works,
// it sends the state to the UI every 0.5 second, when something changed
export class Monitor {
  private runId: string;
  private workflowId: number;
  private campaignId: number;
  private isRunning = false;
  private isSleeping = false; // pause between two rounds
  currentRound = 0;
  mapThread: { [threadID: string]: IFlowProfile } = {};
  private mapNodeError: {
    [nodeID: string]: { timestamp: number; message: string };
  } = {};
  private mapMinMaxDuration: {
    [nodeID: string]: { min: number; max: number };
  } = {};
  // nodeId -> how many threads run this node now. NodeSlots counts them, the UI shows it on the node
  private mapNodeSlots: { [nodeId: string]: number } = {};
  private syncIntervalId: ReturnType<typeof setInterval> | null = null;
  private hasPendingUpdates = false;

  constructor(runId: string, workflowId: number, campaignId: number) {
    this.runId = runId;
    this.workflowId = workflowId;
    this.campaignId = campaignId;
  }

  syncDataToUI = () => {
    return {
      runId: this.runId,
      mapThread: this.mapThread,
      mapNodeError: this.mapNodeError,
      isRunning: this.isRunning,
      mapMinMaxDuration: this.mapMinMaxDuration,
      currentRound: this.currentRound,
      isSleeping: this.isSleeping,
      mapNodeSlots: this.mapNodeSlots,
    };
  };

  // every message says which run it is about, the UI ignores the runs it does not show
  private sendToUI = (message: string, payload: { [key: string]: any }) => {
    sendToRenderer(message, {
      ...payload,
      runId: this.runId,
      workflowId: this.workflowId,
      campaignId: this.campaignId,
    });
  };

  start = () => {
    this.isRunning = true;
    this.markPendingUpdate(); // an open editor of this workflow starts to follow the run
    this.syncIntervalId = setInterval(
      this.flushPendingUpdates,
      SEND_TO_UI_INTERVAL_MS,
    );
  };

  // sends the last state to the UI, then forgets what the threads did
  stop = () => {
    this.isRunning = false;
    this.isSleeping = false;
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
    }
    this.markPendingUpdate(); // the UI must hear about it, also when nothing else changed
    this.flushPendingUpdates();

    this.mapThread = {};
    this.mapMinMaxDuration = {};
    this.mapNodeError = {};
    this.mapNodeSlots = {};
  };

  setCurrentRound = (round: number) => {
    this.currentRound = round;
    this.markPendingUpdate();
  };

  setIsSleeping = (isSleeping: boolean) => {
    this.isSleeping = isSleeping;
    this.markPendingUpdate();
  };

  private flushPendingUpdates = () => {
    if (!this.hasPendingUpdates) {
      return;
    }

    this.hasPendingUpdates = false;
    this.sendToUI(MESSAGE.WORKFLOW_BATCH_UPDATE, this.syncDataToUI());
  };

  private markPendingUpdate = () => {
    this.hasPendingUpdates = true;
  };

  setNodeSlotCount = (nodeId: string, runningCount: number) => {
    this.mapNodeSlots[nodeId] = runningCount;
    this.markPendingUpdate();
  };

  cleanUpThread = (threadID?: string) => {
    if (threadID !== undefined) {
      delete this.mapThread[threadID];
    } else {
      this.mapThread = {};
    }

    this.sendToUI(MESSAGE.WORKFLOW_THREAD_STOPPED, {
      threadID,
    });
  };

  addFlowProfileToThread = ({
    threadID,
    flowProfile,
  }: {
    threadID: string;
    flowProfile: IFlowProfile;
  }) => {
    this.mapThread[threadID] = flowProfile;
    this.markPendingUpdate();
  };

  setMinMaxDuration = ({
    nodeID,
    duration,
  }: {
    nodeID: string;
    duration: number;
  }) => {
    const { min = duration, max = duration } =
      this.mapMinMaxDuration[nodeID] || {};
    this.mapMinMaxDuration[nodeID] = {
      min: Math.max(0, Math.min(min, duration)),
      max: Math.max(0, max, duration),
    };
    this.markPendingUpdate();
  };

  setNodeError = ({ nodeID, error }: { nodeID: string; error: Error }) => {
    this.mapNodeError[nodeID] = {
      timestamp: Date.now(),
      message: error.message,
    };
    this.markPendingUpdate();
  };
}
