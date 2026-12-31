import _ from "lodash";
import { uid } from "uid";
import { getNewExecutor } from "@/electron/inject";
import { workflowDB } from "@/electron/database/workflow";
import { LOG_TYPE, NODE_TYPE, WORKFLOW_TYPE } from "@/electron/constant";
import {
  ICampaign,
  ICampaignProfile,
  IHandoffSession,
  IFlowProfile,
  IWorkflowOutputs,
  IRunningWorkflow,
  IWorkflow,
  IWorkflowVariable,
} from "@/electron/type";
import { campaignDB } from "@/electron/database/campaign";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { browserSlotPool } from "@/electron/simulator/browserSlotPool";
import {
  createChildController,
  INodeContext,
  runInNode,
  waitWithSignal,
} from "@/electron/simulator/nodeContext";
import {
  isMoneySent,
  ITransactionResult,
} from "@/electron/simulator/category/onchain/transaction/service";
import { logEveryWhere } from "@/electron/service/util";
import { IWorkflowData, IEdge, INode, IRunInput } from "./common";
import {
  getClaimedProfileIds,
  isProfileClaimedBy,
  moveProfile,
  releaseProfile,
} from "./profileClaim";
import { RunResources } from "./runResources";
import { NodeOutcome, NodeResult, toNodeResult } from "./nodeResult";
import {
  createEndStep,
  getFirstStep,
  getNextStep,
  NextStep,
  ProfileOutcome,
  StepType,
} from "./nextStep";
import {
  checkWorkflow,
  formatWorkflowIssues,
  isNodeReady,
} from "./checkWorkflow";
import { enhanceConfigWithExtensionID, takeSecrets } from "./util";
import { OutputCollector, workflowOutputStore } from "./output";
import { alertNodeError, notifyRunEnded } from "./alert";
import {
  checkEncryptKey,
  checkLicense,
  createTestProfiles,
  loadGlobalVariables,
  loadMapExtensionID,
  prepareCampaignProfiles,
} from "./prepareRun";
import {
  buildCampaignFlowProfile,
  buildHandoffFlowProfile,
  buildTestFlowProfile,
} from "./newFlowProfile";
import { Monitor } from "./monitor";
import { NodeSlots, WaitWithoutNodeSlot } from "./nodeSlots";
import { PauseGate } from "./pauseGate";
import { ProfilePicker } from "./profilePicker";
import { Executor } from "./executor";

// how long to wait before each rerun of a failed profile. After the last one it ends as failed
const RERUN_DELAYS_MS = [5_000, 10_000, 15_000];
// A paused profile waits until the user presses Stop or deletes the thread, however long it takes.
// The wait needs a time, so it waits 1 minute again and again. Stop ends it at once
const PAUSE_LOOP_MS = 60_000;

/**
 * The workflow as it was when the run started. All threads of the run use this copy.
 * Example: the user deletes a node while the run works. The run still uses the old version,
 * the change only counts from the next run
 */
type IGraph = {
  mapExtensionID: { [extensionKey: string]: string };
  nodes: INode[];
  edges: IEdge[];
  numberOfThread: number;
};

// one profile at work on a thread
type IProfileWork = {
  controller: AbortController; // aborted by Stop and "Delete thread"
  listTransaction: ITransactionResult[]; // what this profile sent, over all nodes and reruns
  mapSecret: Map<string, string>; // wallet keys, they are never in a FlowProfile
  // a rerun starts again with these two
  initialFlowProfile: IFlowProfile;
  initialSecrets: Map<string, string>;
  rerunCount: number;
};

const getProfileName = (flowProfile: IFlowProfile): string => {
  return flowProfile.profile?.name || "--";
};

/**
 * How a profile goes through:
 *   prepareBeforeRun        license, profiles, extensions     -> prepareRun.ts
 *   runAllThreads
 *     executeThread         takes one profile after another   -> profilePicker.ts, newFlowProfile.ts
 *       runProfile          one profile, from the first node to its end
 *         runStep           one node
 *           executeNode     waits for a free place            -> nodeSlots.ts
 *             runInSlot     runs it                           -> executor.ts
 *           toNodeResult    how did it go?                    -> nodeResult.ts
 *           getNextStep     where does the profile go now?    -> nextStep.ts
 *         finishProfile     saves the round, closes the browser
 * Executor runs the function that belongs to the type of a Node
 * Monitor keeps the state of each Thread, Profile and Node, and sends it to the UI
 */
export class Workflow {
  readonly runId: string;
  readonly workflowId: number;
  readonly campaignId: number;
  // false after the run ended or was stopped, for ever
  isActive = true;
  // stopped from outside before it was done, also while it waited in the queue
  isInterrupted = true;
  // when it got its turn. Empty while it waits in the queue
  workingSince: number | null = null;
  executor: Executor;
  monitor: Monitor;
  profilePicker: ProfilePicker;
  private nodeSlots: NodeSlots;
  private input: IRunInput;
  private createdAt = Date.now();
  private resources = new RunResources();
  // aborted by Stop. Every profile has its own signal below it
  private stopController = new AbortController();
  private pauseGate = new PauseGate();
  private mapWork: Map<string, IProfileWork> = new Map(); // by threadID
  private graph: IGraph = {
    mapExtensionID: {},
    nodes: [],
    edges: [],
    numberOfThread: 1,
  };
  private workflow: IWorkflow | null = null;
  private campaign: ICampaign | null = null;
  private session: IHandoffSession | null;
  private handoffToNext: boolean;
  private globalVariables: IWorkflowVariable[] = [];
  private outputCollector = new OutputCollector([]); // gets the nodes in prepareBeforeRun()
  // how each profile ended (last outcome wins), kept after the run for the history
  private mapProfileOutcome: Map<string, ProfileOutcome> = new Map();
  // the run was ended by the STOP_SCRIPT processor
  private isEndedByNode = false;
  // all "Delete thread" of the user so far, done when their browsers are closed
  private deletingThread: Promise<unknown> = Promise.resolve();
  // done when the run is stopped and everything it opened is closed
  private stopped: Promise<void>;
  private resolveStopped: () => void = () => {};
  // the run got its names, was paused or continued, or it ended
  private onChanged: (run: Workflow) => void;

  constructor(input: IRunInput, onChanged: (run: Workflow) => void) {
    this.runId = uid(16);
    this.input = input;
    this.workflowId = input.workflowId;
    this.campaignId = input.campaignId;
    this.onChanged = onChanged;
    this.session = input.session || null;
    this.handoffToNext = Boolean(this.session && input.handoffToNext);
    this.stopped = new Promise((resolve) => {
      this.resolveStopped = resolve;
    });

    this.executor = getNewExecutor(this.runId, this.resources);
    // give ThreadManager access to session so it can reuse open browsers from previous job
    this.executor.threadManager.setSession(this.session);
    this.monitor = new Monitor(this.runId, this.workflowId, this.campaignId);
    this.nodeSlots = new NodeSlots(this.monitor.setNodeSlotCount);
    this.profilePicker = new ProfilePicker(
      this.runId,
      this.executor,
      this.monitor,
      this.stopSignal,
    );
  }

  get stopSignal(): AbortSignal {
    return this.stopController.signal;
  }

  getInfo = (): IRunningWorkflow => {
    return {
      runId: this.runId,
      workflowId: this.workflowId,
      campaignId: this.campaignId,
      workflowName: this.workflow?.name,
      workflowNote: this.workflow?.note,
      campaignName: this.campaign?.name,
      startedAt: this.workingSince || this.createdAt,
      pipelineExecutionId: this.input.pipelineExecutionId,
      pipelineId: this.input.pipelineId,
      pipelineStepId: this.input.pipelineStepId,
      scheduleId: this.input.scheduleId,
      isWaiting: !this.workingSince,
      isPaused: this.pauseGate.isClosed,
      waitingBrowserCount: browserSlotPool.countWaiting(this.runId),
    };
  };

  getProfileCount = (): {
    total: number;
    success: number;
    failed: number;
    skipped: number;
  } => {
    const count = _.countBy([...this.mapProfileOutcome.values()]);
    const success = count[ProfileOutcome.SUCCESS] || 0;
    const failed = count[ProfileOutcome.FAILED] || 0;
    const skipped = count[ProfileOutcome.SKIPPED] || 0;
    return { total: success + failed, success, failed, skipped };
  };

  runWorkflow = async (): Promise<IWorkflowOutputs | null> => {
    let isCompleted = false;
    let runError: Error | null = null;
    this.workingSince = Date.now();
    try {
      const err = await this.prepareBeforeRun();
      if (!this.isActive) {
        return null; // Stop was pressed while preparing, that is not a failure
      }
      if (err) {
        throw err;
      }
      this.applyOverrideVariables();
      this.onChanged(this);

      this.log(LOG_TYPE.INFO, "workflow started");
      await Promise.race([this.runAllThreads(), this.stopped]);

      const outputs = this.outputCollector.finish();
      workflowOutputStore.setLast(this.workflowId, this.campaignId, outputs);
      isCompleted = this.isActive || this.isEndedByNode;
      return outputs;
    } catch (err: any) {
      this.log(LOG_TYPE.ERROR, `error occur: ${err?.message}`);
      runError = err;
      throw err;
    } finally {
      this.isInterrupted = !this.isActive && !this.isEndedByNode;
      if (isCompleted) {
        this.log(LOG_TYPE.SUCCESS, "workflow completed");
      } else if (!this.isInterrupted) {
        this.log(LOG_TYPE.ERROR, "workflow failed");
      }
      await this.closeRun(); // the run always ends here, also when it failed
      const isDone = isCompleted && !this.handoffToNext;
      if (!this.isInterrupted && (isDone || runError)) {
        this.notifyEnded(runError);
      }
    }
  };

  private notifyEnded = (runError: Error | null) => {
    const { success, failed, skipped } = this.getProfileCount();
    notifyRunEnded({
      runId: this.runId,
      isRunWithCampaign: Boolean(this.campaignId),
      error: runError?.message,
      success,
      failed,
      skipped,
    });
  };

  // Override workflow variables if provided (e.g. from Telegram bot)
  private applyOverrideVariables = () => {
    const { overrideListVariable } = this.input;
    if (!overrideListVariable?.length || !this.workflow) {
      return;
    }
    this.workflow.listVariable = (this.workflow.listVariable || []).map(
      (existingVariable: IWorkflowVariable) => {
        const overrideVariable = overrideListVariable.find(
          (candidateOverride: IWorkflowVariable) =>
            candidateOverride.variable === existingVariable.variable,
        );
        return overrideVariable
          ? { ...existingVariable, value: overrideVariable.value }
          : existingVariable;
      },
    );
  };

  private runAllThreads = async () => {
    // wait for every thread, also when one of them throws: the run is over when nothing works any more
    const results = await Promise.allSettled(
      _.range(this.graph.numberOfThread).map((threadIndex) =>
        this.executeThread(threadIndex.toString()),
      ),
    );
    const failedThread = results.find((result) => result.status === "rejected");
    if (failedThread) {
      throw (failedThread as PromiseRejectedResult).reason;
    }
  };

  private log = (type: LOG_TYPE, message: string, threadId?: string) => {
    logEveryWhere({
      campaignId: this.campaignId,
      workflowId: this.workflowId,
      campaignName: this.campaign?.name,
      workflowName: this.workflow?.name,
      threadId,
      type,
      message,
    });
  };

  // stopped from outside: the Stop button, a pipeline, a schedule...
  stopWorkflow = async (): Promise<void> => {
    if (this.isActive) {
      this.log(LOG_TYPE.INFO, "workflow stopped");
    }
    await this.closeRun();
  };

  // the processors that work now still finish, then their profiles wait. Nothing new starts
  pause = () => {
    // a run that waits for its turn has nothing to pause
    if (!this.isActive || !this.workingSince || this.pauseGate.isClosed) {
      return;
    }
    this.log(LOG_TYPE.INFO, "workflow paused");
    this.pauseGate.close();
    this.monitor.setIsPaused(true);
    this.onChanged(this);
  };

  resume = () => {
    if (!this.isActive || !this.pauseGate.isClosed) {
      return;
    }
    this.log(LOG_TYPE.INFO, "workflow continues");
    this.pauseGate.open();
    this.monitor.setIsPaused(false);
    this.onChanged(this);
  };

  // ends the run and closes everything it opened
  private closeRun = async (): Promise<void> => {
    if (!this.isActive) {
      return this.stopped;
    }

    this.isActive = false;
    this.stopController.abort(new Error("Workflow was stopped"));
    try {
      this.monitor.stop();
      await this.resources.closeAll();
      await this.executor.threadManager.stopThread();
      await this.releaseAllProfiles();
    } finally {
      // RunManager keeps the ended run to show its result, that does not need the key
      this.input = { ...this.input, encryptKey: undefined };
      this.onChanged(this);
      this.resolveStopped();
    }
  };

  // Stop: gives back the profiles that did not finish, so another run can take them. The round stays
  private releaseAllProfiles = async () => {
    const listProfileId = getClaimedProfileIds(this.runId);
    if (listProfileId.length === 0) {
      return;
    }
    await campaignProfileDB.updateListCampaignProfile(
      false,
      listProfileId,
      { isRunning: false },
      this.campaignId,
    );
    listProfileId.forEach((profileId) => releaseProfile(profileId, this.runId));
  };

  // the user deleted these threads: their profiles end as failed and the threads take the next ones
  deleteThreads = async (listThreadID: string[]) => {
    this.mapWork.forEach(({ controller }, workThreadID) => {
      if (listThreadID.includes(workThreadID)) {
        controller.abort(new Error("Thread was deleted"));
      }
    });
    const deleting = Promise.all(listThreadID.map(this.stopThread));
    this.deletingThread = Promise.allSettled([this.deletingThread, deleting]);
    await deleting;
  };

  private stopThread = async (threadID: string) => {
    this.monitor.cleanUpThread(threadID);
    await this.executor.threadManager.stopThread(threadID);
  };

  // takes profiles one by one until there is none left
  private executeThread = async (threadID: string) => {
    this.log(LOG_TYPE.INFO, `thread ${threadID} started`, threadID);

    while (this.isActive) {
      await this.pauseGate.wait(this.stopSignal);
      if (!this.isActive) {
        break;
      }

      const flowProfile = await this.getNewFlowProfile(threadID);
      if (!flowProfile) {
        break;
      }

      this.log(
        LOG_TYPE.INFO,
        `new profile ${getProfileName(flowProfile)}`,
        threadID,
      );
      await this.runProfile(flowProfile);
    }
  };

  // runs one profile from the first node to its end. The profile is always released
  private runProfile = async (newFlowProfile: IFlowProfile) => {
    const { nodes, edges } = this.graph;
    const { threadID, profile } = newFlowProfile;
    const [initialFlowProfile, initialSecrets] = takeSecrets(
      newFlowProfile,
      this.session?.takeSecrets(profile?.id || 0),
    );
    let flowProfile = initialFlowProfile;
    let step = getFirstStep(nodes, edges);
    const { controller, removeListener } = createChildController(
      this.stopController.signal,
    );
    const work: IProfileWork = {
      controller,
      listTransaction: [],
      mapSecret: new Map(initialSecrets),
      initialFlowProfile,
      initialSecrets,
      rerunCount: 0,
    };
    this.mapWork.set(threadID, work);

    try {
      if (this.isActive) {
        this.monitor.addFlowProfileToThread({ threadID, flowProfile });
      }

      while (step.type !== StepType.END && this.isThreadActive(threadID)) {
        if (step.type === StepType.PAUSE) {
          await this.waitForUser(flowProfile);
        } else if (step.type === StepType.RERUN_PROFILE) {
          [flowProfile, step] = await this.rerunProfile(flowProfile, work);
        } else {
          [flowProfile, step] = await this.runStep(flowProfile, step);
        }
      }
    } catch (err: any) {
      this.log(LOG_TYPE.ERROR, `error occur: ${err?.message}`, threadID);
      step = createEndStep(ProfileOutcome.FAILED);
    } finally {
      const outcome = this.getProfileOutcome(step, threadID);
      removeListener();
      this.mapWork.delete(threadID);
      await this.finishProfile(flowProfile, outcome, work.mapSecret);
    }
  };

  // starts again from the first node, or ends as failed when it must not run again
  private rerunProfile = async (
    flowProfile: IFlowProfile,
    work: IProfileWork,
  ): Promise<[IFlowProfile, NextStep]> => {
    const { nodes, edges } = this.graph;
    const { initialFlowProfile, initialSecrets, rerunCount } = work;
    const blocker = this.getRerunBlocker(work.listTransaction, rerunCount);
    if (blocker) {
      this.log(
        LOG_TYPE.WARNING,
        `profile ${getProfileName(flowProfile)} ${blocker}`,
        flowProfile.threadID,
      );
      return [flowProfile, createEndStep(ProfileOutcome.FAILED)];
    }

    await this.waitBeforeRerun(initialFlowProfile, rerunCount);
    work.rerunCount += 1;
    work.mapSecret = new Map(initialSecrets);
    return [initialFlowProfile, getFirstStep(nodes, edges)];
  };

  // why the profile must not run again, or null when it can
  private getRerunBlocker = (
    listTransaction: ITransactionResult[],
    rerunCount: number,
  ): string | null => {
    if (listTransaction.some(isMoneySent)) {
      return "already sent a transaction, it does not run again by itself";
    }
    if (rerunCount >= RERUN_DELAYS_MS.length) {
      return `still fails after ${rerunCount} reruns`;
    }
    return null;
  };

  private getProfileOutcome = (
    step: NextStep,
    threadID: string,
  ): ProfileOutcome => {
    if (!this.isActive) {
      // it reached the Stop Script node, or the end at the same moment
      if (
        this.isEndedByNode &&
        step.profileOutcome === ProfileOutcome.SUCCESS
      ) {
        return ProfileOutcome.SUCCESS;
      }
      return ProfileOutcome.CANCELLED;
    }
    // the user deleted the thread
    if (!this.isThreadActive(threadID)) {
      return ProfileOutcome.FAILED;
    }
    return step.profileOutcome || ProfileOutcome.FAILED;
  };

  // false after the run was stopped, or after the user deleted this thread
  private isThreadActive = (threadID: string): boolean => {
    return (
      this.isActive &&
      Boolean(this.monitor.mapThread[threadID]) &&
      !this.mapWork.get(threadID)?.controller.signal.aborted
    );
  };

  private waitWhileActive = async (durationMs: number, threadID: string) => {
    const signal = this.mapWork.get(threadID)?.controller.signal;
    await waitWithSignal(durationMs, signal).catch(() => {});
  };

  // The user paused the run: the profile waits for Continue
  private holdWhilePaused = async (flowProfile: IFlowProfile) => {
    const { threadID } = flowProfile;
    const signal = this.mapWork.get(threadID)?.controller.signal;
    if (!signal || !this.pauseGate.isClosed || !this.isThreadActive(threadID)) {
      return;
    }

    this.monitor.addFlowProfileToThread({
      threadID,
      flowProfile: { ...flowProfile, isHeld: true },
    });
    await this.pauseGate.wait(signal);
    if (this.isThreadActive(threadID)) {
      this.monitor.addFlowProfileToThread({ threadID, flowProfile });
    }
  };

  // a paused profile keeps its thread and its browser until the user stops the run or deletes the thread
  private waitForUser = async (flowProfile: IFlowProfile) => {
    const { threadID, config } = flowProfile;
    this.log(
      LOG_TYPE.WARNING,
      `pause thread when Processor has error, thread ${threadID}, Processor name: ${config?.name}`,
      threadID,
    );
    this.monitor.addFlowProfileToThread({
      threadID,
      flowProfile: { ...flowProfile, isPaused: true },
    });

    while (this.isThreadActive(threadID)) {
      await this.waitWhileActive(PAUSE_LOOP_MS, threadID);
    }
  };

  // closes the browser of the failed try, then waits: 5, 10 or 15 seconds
  private waitBeforeRerun = async (
    initialFlowProfile: IFlowProfile,
    rerunCount: number,
  ): Promise<void> => {
    const { threadID } = initialFlowProfile;
    const delayMs = RERUN_DELAYS_MS[rerunCount];
    this.log(
      LOG_TYPE.WARNING,
      `profile ${getProfileName(initialFlowProfile)} runs again in ${delayMs / 1000}s (${rerunCount + 1}/${RERUN_DELAYS_MS.length})`,
      threadID,
    );

    if (!this.executor.threadManager.shouldKeepBrowser(threadID)) {
      await this.executor.threadManager.stopThread(threadID);
    }

    if (this.isThreadActive(threadID)) {
      this.monitor.addFlowProfileToThread({
        threadID,
        flowProfile: {
          ...initialFlowProfile,
          nextRunTimestamp: Date.now() + delayMs,
        },
      });
    }
    await this.waitWhileActive(delayMs, threadID);
  };

  // runs the node of @step, then says what comes next
  private runStep = async (
    flowProfile: IFlowProfile,
    step: NextStep,
  ): Promise<[IFlowProfile, NextStep]> => {
    const { nodes, edges, mapExtensionID } = this.graph;
    const { threadID } = flowProfile;
    const nodeId = step.nodeId || "";
    const node = _.find(nodes, { id: nodeId });

    if (node?.type === NODE_TYPE.END_NODE) {
      return [flowProfile, createEndStep(ProfileOutcome.SUCCESS)];
    }
    if (!node || !isNodeReady(node)) {
      const error = new Error("Processor is disabled or not configured");
      this.log(
        LOG_TYPE.ERROR,
        `${error.message}, Processor name: ${node?.data?.config?.name}`,
        threadID,
      );
      this.monitor.setNodeError({ nodeID: nodeId, error });
      return [flowProfile, createEndStep(ProfileOutcome.FAILED)];
    }

    // get extension ID, enhance config for Profile
    const config = enhanceConfigWithExtensionID(
      node.data.config,
      mapExtensionID,
    );
    const currentTime = Date.now();
    let updatedFlowProfile: IFlowProfile = {
      ...flowProfile,
      nodeID: nodeId,
      edgeID: null,
      nextRunTimestamp: currentTime,
      config,
      startTimestamp: currentTime,
      endTimestamp: null,
    };
    if (config.workflowType === WORKFLOW_TYPE.GENERATE_PROFILE) {
      updatedFlowProfile.lastRunDuration = 0;
    }

    this.log(
      LOG_TYPE.INFO,
      `profile ${getProfileName(flowProfile)} arrives to Processor ${config.workflowType}`,
      threadID,
    );
    this.monitor.addFlowProfileToThread({
      threadID,
      flowProfile: updatedFlowProfile,
    });

    if (config.workflowType === WORKFLOW_TYPE.STOP_SCRIPT) {
      await this.endRunByNode(flowProfile);
      return [updatedFlowProfile, createEndStep(ProfileOutcome.SUCCESS)];
    }

    let error: Error | null = null;
    [updatedFlowProfile, error] = await this.executeNode(updatedFlowProfile);
    if (!this.isThreadActive(threadID)) {
      this.log(
        LOG_TYPE.INFO,
        `profile ${getProfileName(flowProfile)} ignore result when thread is terminated`,
        threadID,
      );
      return [updatedFlowProfile, createEndStep(ProfileOutcome.FAILED)];
    }

    const result = toNodeResult(error);
    this.reportNodeResult(updatedFlowProfile, result);

    const nextStep = getNextStep(nodes, edges, nodeId, result);
    updatedFlowProfile = await this.waitAfterNode(updatedFlowProfile, nextStep);
    return [updatedFlowProfile, nextStep];
  };

  // waits for a free place on the node, then runs it
  private executeNode = async (
    flowProfile: IFlowProfile,
  ): Promise<[IFlowProfile, Error | null]> => {
    const { threadID, config, nodeID } = flowProfile;
    const work = this.mapWork.get(threadID);
    if (!this.isThreadActive(threadID) || !work) {
      return [flowProfile, null];
    }

    const { signal } = work.controller;
    try {
      const [updatedFlowProfile, error] = await this.nodeSlots.run(
        nodeID || "",
        this.getMaxConcurrency(config),
        signal,
        (waitWithoutNodeSlot) =>
          this.runInSlot(flowProfile, work, waitWithoutNodeSlot),
      );
      return [
        {
          ...flowProfile,
          ...updatedFlowProfile,
          threadID,
          endTimestamp: Date.now(),
        },
        error,
      ];
    } catch (err: any) {
      if (signal.aborted) {
        return [flowProfile, null]; // stopped while it waited or worked: runStep ignores the result
      }
      throw err;
    }
  };

  // the profile has its place on the node now
  private runInSlot = async (
    flowProfile: IFlowProfile,
    work: IProfileWork,
    waitWithoutNodeSlot: WaitWithoutNodeSlot,
  ): Promise<[IFlowProfile | null, Error | null]> => {
    const startedFlowProfile = await this.holdBeforeNode(
      flowProfile,
      waitWithoutNodeSlot,
    );
    work.controller.signal.throwIfAborted(); // stopped while it was held: the node must not run

    const workflowType = flowProfile.config?.workflowType || "";
    const context = this.createNodeContext(
      startedFlowProfile,
      work,
      waitWithoutNodeSlot,
    );
    return runInNode(context, () =>
      this.executor.runNode(workflowType, startedFlowProfile),
    );
  };

  // It can wait for its place since before the user pressed Pause. It gives the place
  // away while it is held, so the profiles behind it come here and are held too
  private holdBeforeNode = async (
    flowProfile: IFlowProfile,
    waitWithoutNodeSlot: WaitWithoutNodeSlot,
  ): Promise<IFlowProfile> => {
    let startedFlowProfile = flowProfile;
    while (
      this.pauseGate.isClosed &&
      this.isThreadActive(flowProfile.threadID)
    ) {
      await waitWithoutNodeSlot(() => this.holdWhilePaused(flowProfile));
      startedFlowProfile = { ...flowProfile, startTimestamp: Date.now() };
    }
    return startedFlowProfile;
  };

  // what the running node can read with getNodeContext()
  private createNodeContext = (
    startedFlowProfile: IFlowProfile,
    { controller, listTransaction, mapSecret }: IProfileWork,
    waitWithoutNodeSlot: WaitWithoutNodeSlot,
  ): INodeContext => ({
    signal: controller.signal,
    holdWhilePaused: (flowProfile) =>
      this.holdBeforeNode(flowProfile, waitWithoutNodeSlot),
    setIsWaitingBrowser: (isWaitingBrowser) => {
      const { threadID } = startedFlowProfile;
      if (!this.isThreadActive(threadID)) {
        return;
      }
      this.monitor.addFlowProfileToThread({
        threadID,
        flowProfile: { ...startedFlowProfile, isWaitingBrowser },
      });
    },
    listTransaction,
    mapSecret,
    waitWithoutNodeSlot,
    pipelineExecutionId: this.input.pipelineExecutionId,
    logInfo: {
      campaignId: this.campaignId,
      workflowId: this.workflowId,
      campaignName: this.campaign?.name,
      workflowName: this.workflow?.name,
      threadId: startedFlowProfile.threadID,
    },
  });

  // "Max concurrency" of the node, from 1 to the number of threads of the run
  private getMaxConcurrency = (config: IFlowProfile["config"]): number => {
    const { numberOfThread } = this.graph;
    const maxConcurrency = (config as any)?.maxConcurrency || numberOfThread;
    return Math.max(1, Math.min(maxConcurrency, numberOfThread));
  };

  // "wait" setting of the node. A paused profile and a rerun have their own waiting
  private waitAfterNode = async (
    flowProfile: IFlowProfile,
    nextStep: NextStep,
  ): Promise<IFlowProfile> => {
    if (nextStep.type !== StepType.RUN_NODE && nextStep.type !== StepType.END) {
      return flowProfile;
    }

    const sleepMs = (flowProfile?.config?.sleep || 0) * 1000;
    const waitingFlowProfile: IFlowProfile = {
      ...flowProfile,
      nodeID: null,
      edgeID: nextStep.edgeId || null,
      nextRunTimestamp: Date.now() + sleepMs,
    };
    const { threadID } = flowProfile;
    this.monitor.addFlowProfileToThread({
      threadID,
      flowProfile: waitingFlowProfile,
    });
    await this.waitWhileActive(sleepMs, threadID);
    // no line after the last node, so no queue to show it in: it stays on the node
    await this.holdWhilePaused(
      nextStep.edgeId
        ? waitingFlowProfile
        : { ...waitingFlowProfile, nodeID: flowProfile.nodeID },
    );
    return waitingFlowProfile;
  };

  // STOP_SCRIPT processor: mark all profiles completed, then stop this run
  private endRunByNode = async ({ profile }: IFlowProfile) => {
    if (this.campaign) {
      const err = await campaignProfileDB.updateListCampaignProfile(
        true,
        [],
        { round: this.campaign?.numberOfRound },
        this.campaignId,
      );
      if (err) {
        this.log(LOG_TYPE.ERROR, `error occur: ${err?.message}`);
      }
    }

    // counted before the run ends: finishProfile() comes too late for it
    if (profile?.id) {
      this.mapProfileOutcome.set(profile.id.toString(), ProfileOutcome.SUCCESS);
    }
    this.isEndedByNode = true;
    await this.closeRun();
  };

  private reportNodeResult = (
    flowProfile: IFlowProfile,
    { outcome, error }: NodeResult,
  ) => {
    const { threadID } = flowProfile;
    const nodeID = flowProfile?.nodeID!;

    // "loop done" is not worth a mark on the node. A false condition and a skipped profile are
    if (error && outcome !== NodeOutcome.LOOP_DONE) {
      this.monitor.setNodeError({ nodeID, error });
    }
    if (error && outcome === NodeOutcome.FAILED) {
      this.log(LOG_TYPE.ERROR, `error occur: ${error?.message}`, threadID);
      alertNodeError(flowProfile, error, this.workflow, this.campaign);
    } else if (error) {
      this.log(LOG_TYPE.INFO, error.message, threadID);
    }

    const runDuration =
      (flowProfile.endTimestamp || 0) - (flowProfile.startTimestamp || 0);
    this.monitor.setMinMaxDuration({ nodeID, duration: runDuration });
    flowProfile.lastRunDuration = runDuration;
    this.monitor.addFlowProfileToThread({ threadID, flowProfile });
  };

  // always called once per profile, whatever happened to it
  private finishProfile = async (
    flowProfile: IFlowProfile,
    outcome: ProfileOutcome,
    mapSecret: Map<string, string>,
  ) => {
    await this.deletingThread; // the browser may still be closing after "Delete thread"

    const { profile, threadID } = flowProfile;
    const profileId = profile?.id || 0;
    // Stop already gave the profile back, and a newer run may work on it now
    if (this.campaignId && !isProfileClaimedBy(profileId, this.runId)) {
      return;
    }

    const profileState = {
      id: profile?.id,
      campaignId: profile?.campaignId,
      isRunning: false,
    };
    const isSuccess = outcome === ProfileOutcome.SUCCESS;
    const isHandedOver = isSuccess && this.handoffToNext && Boolean(profileId);
    let saveErr: Error | null = null;

    if (outcome === ProfileOutcome.CANCELLED) {
      saveErr = await this.updateProfile(profileState); // keep the round: the profile did not finish
    } else {
      if (profile?.id) {
        this.mapProfileOutcome.set(profile.id.toString(), outcome);
      }
      this.log(
        outcome === ProfileOutcome.FAILED ? LOG_TYPE.WARNING : LOG_TYPE.SUCCESS,
        `profile ${getProfileName(flowProfile)} ended: ${outcome}, clean up thread`,
        threadID,
      );
      if (isSuccess) {
        this.outputCollector.add(flowProfile, mapSecret);
      }
      if (isHandedOver) {
        await this.handOverProfile(flowProfile, mapSecret);
      }

      const round = profile?.round || 0;
      saveErr = await this.updateProfile({
        ...profileState,
        // a handed over profile counts as one round when the pipeline ends, see session.destroy()
        round: isHandedOver ? round : round + 1,
      });
    }

    await this.stopThread(threadID);
    if (saveErr) {
      // Keep the profile until the run ends. Its round is still the old one, so this run
      // would take it again and send its transactions twice
      this.log(
        LOG_TYPE.ERROR,
        `can not save the round of profile ${getProfileName(flowProfile)}: ${saveErr.message}`,
        threadID,
      );
      return;
    }
    // at the end: another run may take the profile from here on
    if (this.campaignId) {
      releaseProfile(profileId, this.runId);
    }
  };

  // gives the profile and its browser to the session, for the next step of the pipeline
  private handOverProfile = async (
    flowProfile: IFlowProfile,
    mapSecret: Map<string, string>,
  ) => {
    const { profile, threadID } = flowProfile;
    const session = this.session!;
    const profileId = profile?.id!;
    session.handoffFlowProfile(
      profileId,
      { ...flowProfile, profile: { ...profile, isRunning: false } },
      mapSecret,
    );
    moveProfile(profileId, this.runId, session.id);

    const simulator = this.executor.threadManager.takeSimulator(threadID);
    if (simulator) {
      session.saveSimulator(profileId, simulator);
    }
  };

  private updateProfile = async (
    profile: ICampaignProfile,
  ): Promise<Error | null> => {
    if (this.campaignId) {
      const [, err] = await campaignProfileDB.updateCampaignProfile(profile);
      return err;
    }

    this.profilePicker.updateTestProfile(profile);
    return null;
  };

  private prepareBeforeRun = async (): Promise<Error | null> => {
    this.monitor.start();

    const licenseErr = await checkLicense();
    if (licenseErr) {
      return licenseErr;
    }

    const [workflowData, workflowErr] = await this.loadWorkflow();
    if (workflowErr) {
      return workflowErr;
    }
    const [globalVariables, variableErr] = await loadGlobalVariables(
      this.workflow?.data || "",
    );
    if (variableErr) {
      return variableErr;
    }
    this.globalVariables = globalVariables;

    const [numberOfThread, profileErr] =
      await this.prepareProfiles(workflowData);
    if (profileErr) {
      return profileErr;
    }

    const [mapExtensionID, extensionErr] = await loadMapExtensionID();
    if (extensionErr) {
      return extensionErr;
    }

    const { nodes, edges } = workflowData;
    this.graph = { mapExtensionID, nodes, edges, numberOfThread };
    this.outputCollector = new OutputCollector(nodes);
    return null;
  };

  // loads the workflow and checks that it can run
  private loadWorkflow = async (): Promise<[IWorkflowData, Error | null]> => {
    const emptyData: IWorkflowData = { nodes: [], edges: [] };
    const [workflow, err] = await workflowDB.getOneWorkflow(this.workflowId);
    if (err) {
      return [emptyData, err];
    }
    this.workflow = workflow;

    const workflowData: IWorkflowData = workflow?.data
      ? JSON.parse(workflow.data)
      : emptyData;
    const { nodes, edges } = workflowData;
    const issues = checkWorkflow(nodes, edges);
    if (issues.length > 0) {
      return [
        workflowData,
        new Error(
          `Workflow is not ready to run: ${formatWorkflowIssues(issues, nodes)}`,
        ),
      ];
    }
    return [workflowData, null];
  };

  // makes the profiles ready to be picked. Returns how many threads work on them
  private prepareProfiles = async (
    workflowData: IWorkflowData,
  ): Promise<[number, Error | null]> => {
    if (!this.campaignId) {
      const numberOfThread = this.workflow?.numberOfThread || 1;
      this.profilePicker.setTestProfiles(
        createTestProfiles(
          workflowData,
          numberOfThread,
          this.workflow?.numberOfRound || 1,
          this.input,
        ),
      );
      return [numberOfThread, null];
    }

    const [campaign, campaignErr] = await campaignDB.getOneCampaign(
      this.campaignId,
    );
    if (campaignErr) {
      return [0, campaignErr];
    }
    this.campaign = campaign;

    // before the rounds are reset, so a wrong key does not lose the progress
    const encryptKeyErr = campaign
      ? await checkEncryptKey(campaign, this.input)
      : null;
    if (encryptKeyErr) {
      return [0, encryptKeyErr];
    }

    // stopped while preparing: leave the campaign as it is
    if (!this.isActive) {
      return [0, new Error("Workflow was stopped")];
    }
    const prepareErr = await prepareCampaignProfiles(this.input);
    return [campaign?.numberOfThread || 1, prepareErr];
  };

  private getNewFlowProfile = async (
    threadID: string,
  ): Promise<IFlowProfile | null> => {
    const { session, campaign, workflow, profilePicker } = this;
    const source = {
      input: this.input,
      workflow,
      campaign,
      globalVariables: this.globalVariables,
    };

    // profiles of the previous job come first
    if (session) {
      const handoffFlowProfile = await profilePicker.takeFromSession(session);
      if (handoffFlowProfile) {
        return buildHandoffFlowProfile(source, threadID, handoffFlowProfile);
      }
    }

    if (campaign) {
      const profile = await profilePicker.takeFromCampaign(
        campaign,
        this.input.encryptKey,
      );
      if (!profile) {
        this.log(LOG_TYPE.INFO, "no profile left to run", threadID);
        return null;
      }
      return buildCampaignFlowProfile(source, threadID, profile);
    }

    const testFlowProfile = await profilePicker.takeTestProfile(
      workflow?.numberOfRound || 1,
    );
    if (!testFlowProfile) {
      return null;
    }
    return buildTestFlowProfile(source, threadID, testFlowProfile);
  };
}
