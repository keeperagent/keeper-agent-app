import {
  createChildController,
  getNodeContext,
  raceWithSignal,
  runInNode,
  waitWithSignal,
  NODE_TIMEOUT_MESSAGE,
} from "@/electron/simulator/nodeContext";
import {
  canSendAgain,
  isTransactionMaybeSent,
  ITransactionResult,
} from "@/electron/simulator/category/onchain/transaction/service";
import { hideSecretsInError } from "@/electron/simulator/util";
import { logEveryWhere } from "@/electron/service/util";

// A node hits its timeout, but it already sent a transaction: did it work or not?
// It gets 15 more seconds to find out. It can not send anything new in this time
const WAIT_FOR_RESULT_AFTER_TIMEOUT_MS = 15_000;

/**
 * Runs the work of a node, and again when it fails ("Retry" of the node).
 * Example: retry is 2, so the node has 3 tries. The last error is thrown.
 * It does not try again after Stop, or when a transaction was already sent
 */
export const runWithRetry = async <T>({
  task,
  taskName,
  maxRetries,
  timeout,
}: {
  task: () => Promise<T>;
  taskName: string;
  maxRetries: number;
  timeout?: number;
}): Promise<T> => {
  let attempt = 0;
  while (true) {
    const listTransaction: ITransactionResult[] = [];
    try {
      return await runAttempt(task, listTransaction, timeout);
    } catch (err: any) {
      hideSecretsInError(err); // before the log, the node and Telegram get it
      if (getNodeContext()?.signal.aborted) {
        throw err; // stopped by the user
      }
      if (!canSendAgain(listTransaction)) {
        logEveryWhere({
          ...getNodeContext()?.logInfo,
          message: `runNormalTask ${taskName}() does not retry, a transaction was sent: ${err?.message}`,
        });
        throw err;
      }
      if (attempt >= maxRetries) {
        throw err;
      }
      attempt++;
      logEveryWhere({
        message: `runNormalTask ${taskName}() failed (attempt ${attempt}/${maxRetries + 1}), retrying error: ${err?.message}`,
      });
    }
  }
};

// One try of a node. When it is over, by a timeout or by Stop, its code can send nothing any more
const runAttempt = async <T>(
  task: () => Promise<T>,
  listTransaction: ITransactionResult[],
  timeout?: number,
): Promise<T> => {
  const nodeContext = getNodeContext();
  const { controller, removeListener } = createChildController(
    nodeContext?.signal,
  );
  const { signal } = controller;
  let timer: ReturnType<typeof setTimeout> | undefined;
  if (timeout) {
    timer = setTimeout(
      () => controller.abort(Error(NODE_TIMEOUT_MESSAGE)),
      timeout,
    );
  }

  const running = runInNode(
    {
      signal,
      listTransaction,
      logInfo: nodeContext?.logInfo || {},
      mapSecret: nodeContext?.mapSecret || new Map(),
      waitWithoutNodeSlot: nodeContext?.waitWithoutNodeSlot,
      pipelineExecutionId: nodeContext?.pipelineExecutionId,
    },
    task,
  );

  try {
    return await raceWithSignal(running, signal);
  } catch (err: any) {
    const isTimeout = signal.aborted && !nodeContext?.signal.aborted;
    if (isTimeout && listTransaction.some(isTransactionMaybeSent)) {
      // it looks for the result one last time. Its answer says more than "Timeout"
      return await Promise.race([
        running,
        waitWithSignal(
          WAIT_FOR_RESULT_AFTER_TIMEOUT_MS,
          nodeContext?.signal,
        ).then(() => {
          throw err;
        }),
      ]);
    }
    throw err;
  } finally {
    clearTimeout(timer);
    removeListener();
    controller.abort(Error("The processor already ended"));
    nodeContext?.listTransaction.push(...listTransaction);
  }
};
