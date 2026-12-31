import { AsyncLocalStorage } from "async_hooks";
import { logEveryWhere } from "@/electron/service/util";
import type { ITransactionResult } from "@/electron/simulator/category/onchain/transaction/service";
import type { IFlowProfile, IStructuredLogPayload } from "@/electron/type";

// Data of the node that is running now. Any function the node calls can read it with
// getNodeContext(), so we do not pass it as a parameter
export type INodeContext = {
  signal: AbortSignal; // aborted by Stop, "Delete thread" and the timeout of the node
  listTransaction: ITransactionResult[]; // every transaction this try wanted to send
  logInfo: IStructuredLogPayload;
  mapSecret: Map<string, string>; // variable name -> key
  waitWithoutNodeSlot?: <T>(task: () => Promise<T>) => Promise<T>;
  pipelineExecutionId?: number; // the entry of this run in the run history
  // waits for Continue if the user pressed Pause, call it just before the node works
  holdWhilePaused?: (flowProfile: IFlowProfile) => Promise<IFlowProfile>;
  setIsWaitingBrowser?: (isWaitingBrowser: boolean) => void;
};

// why the signal of a node is aborted when its time is over
export const NODE_TIMEOUT_MESSAGE = "Timeout";

const storage = new AsyncLocalStorage<INodeContext | undefined>();

export const runInNode = <T>(context: INodeContext, task: () => T): T => {
  return storage.run(context, task);
};

// for work that lives longer than the node that starts it: snipers, price checks
export const runOutsideNode = <T>(task: () => T): T => {
  return storage.run(undefined, task);
};

// nothing in @task can fail or delay the node
export const runInBackground = (taskName: string, task: () => Promise<any>) => {
  runOutsideNode(task).catch((err: any) => {
    logEveryWhere({ message: `${taskName} error: ${err?.message}` });
  });
};

export const getNodeContext = (): INodeContext | undefined => {
  return storage.getStore();
};

// call it just before something that cannot be undone
export const throwIfNodeStopped = () => {
  storage.getStore()?.signal.throwIfAborted();
};

// a stop signal below another one: it is aborted together with @parentSignal, or alone.
// Call @removeListener when the work is done, else the parent keeps the listener
export const createChildController = (
  parentSignal?: AbortSignal,
): { controller: AbortController; removeListener: () => void } => {
  const controller = new AbortController();
  const onParentAbort = () => controller.abort(parentSignal?.reason);
  if (parentSignal?.aborted) {
    onParentAbort();
  } else {
    parentSignal?.addEventListener("abort", onParentAbort, { once: true });
  }

  return {
    controller,
    removeListener: () =>
      parentSignal?.removeEventListener("abort", onParentAbort),
  };
};

/**
 * Stops waiting for @promise at once when the user presses Stop, or when the time is over.
 * The idea: make a second promise that only fails on Stop, and let it race against the work.
 *
 * Example: a page needs 30 seconds to load
 *   0s   the page starts to load, "aborted" waits for Stop
 *   3s   the user presses Stop -> "aborted" fails -> the race is over, the node ends
 *   30s  the page has loaded, but nobody waits for it any more
 *
 * It stops the waiting, not the work: call throwIfNodeStopped() before sending a transaction
 */
export const raceWithSignal = async <T>(
  promise: Promise<T>,
  signal: AbortSignal,
): Promise<T> => {
  // Step 1: a promise that waits for Stop. It never gives a result, it can only fail.
  // onAbort is created outside, because step 2 adds it and step 4 removes it
  let onAbort = () => {};
  const aborted = new Promise<never>((_resolve, reject) => {
    onAbort = () => reject(signal.reason);

    // Step 2: connect it to the signal
    if (signal.aborted) {
      onAbort(); // already stopped: fail now, because the "abort" event comes only once
    } else {
      signal.addEventListener("abort", onAbort, { once: true }); // fail later, on Stop
    }
  });

  try {
    // Step 3: the race, the first one that ends wins
    // - the work finishes: return its result
    // - the work fails: throw its error
    // - Stop or timeout: throw the reason of the stop
    return await Promise.race([promise, aborted]);
  } finally {
    // Step 4: clean up, in all three cases
    signal.removeEventListener("abort", onAbort);
  }
};

/**
 * A sleep that ends at once when the user presses Stop. Then it throws the reason of the stop.
 *
 * Example: a node sleeps for 10 minutes
 *   0m   the sleep starts
 *   2m   the user presses Stop -> it throws, the node does not sleep the other 8 minutes
 */
export const waitWithSignal = async (
  millisecond: number,
  signal?: AbortSignal,
): Promise<void> => {
  // Step 1: a normal sleep. timer is created outside, because step 3 removes it
  let timer: ReturnType<typeof setTimeout> | undefined;
  const waiting = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, millisecond);
  });
  if (!signal) {
    return waiting; // nothing can stop it, so it is only a normal sleep
  }

  try {
    // Step 2: the sleep races against Stop
    await raceWithSignal(waiting, signal);
  } finally {
    // Step 3: after Stop the timer would still run until its end, so remove it
    clearTimeout(timer);
  }
};
