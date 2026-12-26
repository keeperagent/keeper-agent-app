import { logEveryWhere } from "@/electron/service/util";
import {
  getNodeContext,
  runOutsideNode,
  throwIfNodeStopped,
  waitWithSignal,
} from "@/electron/simulator/nodeContext";
import { sendWithTimeout } from "@/electron/simulator/util";
import type { IStructuredLogPayload } from "@/electron/type";

const PREPARE_TIMEOUT_MS = 60_000;
const BROADCAST_TIMEOUT_MS = 30_000;
const CHECK_TIMEOUT_MS = 10_000;
const DEFAULT_WAIT_MS = 3 * 60_000; // when the node has no timeout
const UNKNOWN_WAIT_MS = 15_000;
const DEFAULT_POLL_MS = 2_000;

export enum TransactionStatus {
  NOT_SENT = "NOT_SENT", // it never left the app, or the blockchain refused it
  PENDING = "PENDING", // sent, no result yet
  SUCCESS = "SUCCESS",
  FAILED = "FAILED", // on the blockchain, but nothing moved. Or it expired and can never run
  UNKNOWN = "UNKNOWN", // the answer to the sending got lost
}

export type ITransactionResult = {
  hash: string | null; // set after signing, before sending
  status: TransactionStatus;
  error: Error | null;
  isRepeatable: boolean; // sending it twice moves no money, for example an approval
};

type IFinalResult = {
  status: TransactionStatus.SUCCESS | TransactionStatus.FAILED;
  error?: Error;
};

export type ISignedTransaction = {
  hash: string;
  broadcast: () => Promise<unknown>;
  // sends the same signed transaction again. It cannot run twice
  rebroadcast?: () => Promise<unknown>;
  // true when it is sure that the blockchain did not accept it
  isRejected: (err: any) => Promise<boolean>;
  // null while there is no result
  getResult: () => Promise<IFinalResult | null>;
};

export type ISendTransactionInput = {
  name: string; // for the log
  logInfo?: IStructuredLogPayload; // only outside a workflow, a node has its own
  chain: string;
  walletAddress: string;
  sign: () => Promise<ISignedTransaction>;
  shouldWait: boolean;
  timeout?: number;
  pollInterval?: number;
  isRepeatable?: boolean;
  // for blockchains where the next transaction needs the result of this one
  isQueueHeldUntilDone?: boolean;
};

// chain + wallet -> done when the last transaction in the queue is sent
const mapQueue: Map<string, Promise<void>> = new Map();

// one wallet sends one transaction at a time. The caller must call the returned function
const takeTurn = async (queueKey: string): Promise<() => void> => {
  const previousTurn = mapQueue.get(queueKey) || Promise.resolve();
  let release = () => {};
  const currentTurn = new Promise<void>((resolve) => {
    release = resolve;
  });
  const lastTurn = previousTurn.then(() => currentTurn);
  mapQueue.set(queueKey, lastTurn);
  lastTurn.then(() => {
    if (mapQueue.get(queueKey) === lastTurn) {
      mapQueue.delete(queueKey);
    }
  });

  await previousTurn;
  return release;
};

// looks for the result until @endTime. After an abort it looks one last time
const watchTransaction = async (
  transaction: ITransactionResult,
  signedTransaction: ISignedTransaction,
  endTime: number,
  pollInterval: number,
  signal?: AbortSignal,
): Promise<void> => {
  while (true) {
    const isLastCheck = Boolean(signal?.aborted) || Date.now() >= endTime;
    const result: IFinalResult | null = await sendWithTimeout(
      signedTransaction.getResult(),
      CHECK_TIMEOUT_MS,
    ).catch(() => null);
    if (result) {
      transaction.status = result.status;
      transaction.error = result.error || null;
      return;
    }
    if (isLastCheck) {
      return;
    }

    signedTransaction.rebroadcast?.().catch(() => {});
    await waitWithSignal(pollInterval, signal).catch(() => {});
  }
};

// The only way to send a transaction: sign, keep the hash, send, look for the result
export const sendTransaction = async (
  input: ISendTransactionInput,
): Promise<ITransactionResult> => {
  const { name, walletAddress, shouldWait, isRepeatable } = input;
  const context = getNodeContext();
  const pollInterval = input.pollInterval || DEFAULT_POLL_MS;
  const transaction: ITransactionResult = {
    hash: null,
    status: TransactionStatus.NOT_SENT,
    error: null,
    isRepeatable: Boolean(isRepeatable),
  };
  context?.listTransaction.push(transaction);
  const log = (message: string) => {
    logEveryWhere({
      ...(input.logInfo || context?.logInfo),
      message: `${name}, wallet ${walletAddress}: ${message}`,
    });
  };
  const logResult = () => {
    const reason = transaction.error ? `, ${transaction.error.message}` : "";
    log(`transaction ${transaction.hash} is ${transaction.status}${reason}`);
  };

  const release = await takeTurn(`${input.chain}_${walletAddress}`);
  let watching: Promise<void> | null = null;
  try {
    throwIfNodeStopped();
    const signedTransaction: ISignedTransaction = await sendWithTimeout(
      input.sign(),
      PREPARE_TIMEOUT_MS,
    );
    throwIfNodeStopped();

    // no await between the check above and the sending
    transaction.hash = signedTransaction.hash;
    transaction.status = TransactionStatus.PENDING;
    log(`sending transaction ${transaction.hash}`);
    try {
      await sendWithTimeout(
        signedTransaction.broadcast(),
        BROADCAST_TIMEOUT_MS,
      );
    } catch (err: any) {
      const isRejected = await sendWithTimeout(
        signedTransaction.isRejected(err),
        CHECK_TIMEOUT_MS,
      ).catch(() => false);
      if (isRejected) {
        transaction.status = TransactionStatus.NOT_SENT;
        throw err;
      }
      transaction.status = TransactionStatus.UNKNOWN;
      log(`no clear answer after sending: ${err?.message}`);
    }

    const isUnknown = transaction.status === TransactionStatus.UNKNOWN;
    if (!shouldWait && !isUnknown) {
      // the node goes on, but the log still says what happened
      watching = runOutsideNode(() =>
        watchTransaction(
          transaction,
          signedTransaction,
          Date.now() + DEFAULT_WAIT_MS,
          pollInterval,
        ),
      );
      watching.then(logResult);
      return { ...transaction };
    }

    const waitMs = shouldWait
      ? input.timeout || DEFAULT_WAIT_MS
      : UNKNOWN_WAIT_MS;
    watching = watchTransaction(
      transaction,
      signedTransaction,
      Date.now() + waitMs,
      pollInterval,
      context?.signal,
    );
    if (!input.isQueueHeldUntilDone) {
      release();
    }
    await watching;

    if (transaction.status === TransactionStatus.PENDING) {
      transaction.error = new Error(
        `Transaction ${transaction.hash} was sent, but it is not confirmed yet`,
      );
    } else if (transaction.status === TransactionStatus.UNKNOWN) {
      transaction.error = new Error(
        `It is not known if transaction ${transaction.hash} was sent. Check it before you send it again`,
      );
    }
    logResult();
  } catch (err: any) {
    transaction.error = err;
    log(`transaction was not sent: ${err?.message}`);
  } finally {
    if (input.isQueueHeldUntilDone && watching) {
      watching.finally(release);
    } else {
      release();
    }
  }
  return transaction;
};

const LIST_MAYBE_SENT_STATUS = [
  TransactionStatus.PENDING,
  TransactionStatus.UNKNOWN,
];

export const isTransactionMaybeSent = ({
  status,
}: ITransactionResult): boolean => {
  return LIST_MAYBE_SENT_STATUS.includes(status);
};

// money moved, or it may have moved
export const isMoneySent = (transaction: ITransactionResult): boolean => {
  return (
    !transaction.isRepeatable &&
    (transaction.status === TransactionStatus.SUCCESS ||
      isTransactionMaybeSent(transaction))
  );
};

// a node may run again when it sent nothing, or when everything it sent failed for sure
export const canSendAgain = (
  listTransaction: ITransactionResult[],
): boolean => {
  return !listTransaction.some(
    (transaction) =>
      isMoneySent(transaction) || isTransactionMaybeSent(transaction),
  );
};
