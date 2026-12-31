import _ from "lodash";
import { IFlowProfile, IWorkflowVariable } from "@/electron/type";
import { sendToRenderer } from "@/electron/main";
import { MESSAGE } from "@/electron/constant";

const SEND_TO_UI_INTERVAL_MS = 500;
const HIDDEN_VALUE = "••••••";

const hideSecretValue = (variable: IWorkflowVariable): IWorkflowVariable => {
  if (!variable?.isSecret || !variable?.value) {
    return variable;
  }
  return { ...variable, value: HIDDEN_VALUE };
};

// the workflow and campaign the user has open in the editor, 0 when the editor is closed
let openInEditor = { workflowId: 0, campaignId: 0 };

export const setOpenInEditor = (workflowId: number, campaignId: number) => {
  openInEditor = { workflowId, campaignId };
};

// The copy of a thread for the UI. It has only what the canvas and the queue window show,
// for example no node config. The variables are loaded on request, see getThreadVariableForUI()
const createThreadForUI = (flowProfile: IFlowProfile): IFlowProfile => ({
  ..._.pick(flowProfile, [
    "threadID",
    "nodeID",
    "edgeID",
    "isPaused",
    "isHeld",
    "isWaitingBrowser",
    "initialTimestamp",
    "startTimestamp",
    "nextRunTimestamp",
    "lastRunDuration",
  ]),
  profile: _.pick(flowProfile.profile, ["id", "round"]),
});

// Keeps the state of one run: what every thread, profile and node does now. While the run works,
// it sends the state to the UI every 0.5 second, when something changed and the workflow is open in the editor
export class Monitor {
  private runId: string;
  private workflowId: number;
  private campaignId: number;
  private isRunning = false;
  private isSleeping = false; // pause between two rounds
  private isPaused = false; // the user pressed Pause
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
      mapThread: _.mapValues(this.mapThread, createThreadForUI),
      mapNodeError: this.mapNodeError,
      isRunning: this.isRunning,
      mapMinMaxDuration: this.mapMinMaxDuration,
      currentRound: this.currentRound,
      isSleeping: this.isSleeping,
      isPaused: this.isPaused,
      mapNodeSlots: this.mapNodeSlots,
    };
  };

  // the values of encrypted resource columns are hidden, the nodes keep using the real ones
  getThreadVariableForUI = (threadID: string): IWorkflowVariable[] => {
    const listVariable = this.mapThread[threadID]?.listVariable || [];
    return listVariable.map(hideSecretValue);
  };

  private isOpenInEditor = (): boolean => {
    return (
      openInEditor.workflowId === this.workflowId &&
      openInEditor.campaignId === this.campaignId
    );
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

  // sends the last state to the UI: no threads, but still the errors and times of the nodes
  stop = () => {
    this.isRunning = false;
    this.isSleeping = false;
    this.isPaused = false;
    this.mapThread = {};
    this.mapNodeSlots = {};
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
    }
    this.markPendingUpdate(); // the UI must hear about it, also when nothing else changed
    this.flushPendingUpdates();

    this.mapMinMaxDuration = {};
    this.mapNodeError = {};
  };

  setCurrentRound = (round: number) => {
    this.currentRound = round;
    this.markPendingUpdate();
  };

  setIsSleeping = (isSleeping: boolean) => {
    this.isSleeping = isSleeping;
    this.markPendingUpdate();
  };

  // sent at once: the user waits for the button to change
  setIsPaused = (isPaused: boolean) => {
    this.isPaused = isPaused;
    this.markPendingUpdate();
    this.flushPendingUpdates();
  };

  private flushPendingUpdates = () => {
    if (!this.hasPendingUpdates || !this.isOpenInEditor()) {
      return;
    }

    this.hasPendingUpdates = false;
    this.sendToUI(MESSAGE.WORKFLOW_BATCH_UPDATE, this.syncDataToUI());
  };

  private markPendingUpdate = () => {
    this.hasPendingUpdates = true;
  };

  setNodeSlotCount = (nodeId: string, runningCount: number) => {
    if (!this.isRunning) {
      return;
    }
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
