import _ from "lodash";
import AsyncLock from "async-lock";
import {
  IToolProgress,
  IWalletProgress,
  TOOL_STOP_STATE,
  WALLET_PROGRESS_STATUS,
} from "@/electron/type";
import { getToolDisplayName } from "@/electron/constant";
import { sleep } from "@/electron/service/util";
import { ToolContext } from "@/electron/agentCore/toolContext";
import { extractErrorMessage } from "../utils";
import { BALANCE_SKIP_REASONS, SwapFailureReason } from "./utils";

export const MAX_SWAP_AT_ONCE = 3;

const MIN_WALLET_FOR_PROGRESS = 2;
const PROGRESS_STEP = 500; // ms
const SLOW_READ = 2000; // reading balances is shown only when it takes longer
const MAX_NOTE_LENGTH = 200;
const BUSY_PATTERN = /status code 429/;
const LIST_WAIT_WHEN_BUSY = [2000, 4000, 8000];

export type IWalletResult = {
  wallet: string;
  amount: number;
  fundingToken?: string;
  txHash: string | null;
  error?: string | null;
  failureReason?: SwapFailureReason;
  note?: string; // for the progress card, example: "0.1 SOL → ~118,000 BONK"
};

type IRunWalletsOption = {
  toolContext?: ToolContext;
  toolName: string;
  runId?: string; // the id of this tool call
  signal?: AbortSignal; // the whole agent run was cancelled
  chain: string;
  listWalletAddress: string[];
  maxAtOnce: number;
  isOneAtATimePerWallet?: boolean;
  runWallet: (index: number) => Promise<IWalletResult>;
};

type IRunWalletsResult = {
  results: IWalletResult[]; // same order as the wallets, without the ones that never started
  notStartedCount: number;
};

const getStatus = (result: IWalletResult): WALLET_PROGRESS_STATUS => {
  if (result.txHash && !result.error) {
    return WALLET_PROGRESS_STATUS.DONE;
  }
  if (result.failureReason && BALANCE_SKIP_REASONS.has(result.failureReason)) {
    return WALLET_PROGRESS_STATUS.SKIPPED;
  }
  return WALLET_PROGRESS_STATUS.FAILED;
};

// example: "Swap On Jupiter: 120 of 300 wallets, 115 done, 3 failed, 2 skipped. 180 wallets were not started."
const createReport = (
  toolName: string,
  listWallet: IWalletProgress[],
): string => {
  const mapCount = _.countBy(listWallet, "status");
  const waitingCount = mapCount[WALLET_PROGRESS_STATUS.WAITING] || 0;
  const runningCount = mapCount[WALLET_PROGRESS_STATUS.RUNNING] || 0;
  const finishedCount = listWallet.length - waitingCount - runningCount;
  const listCount = [
    WALLET_PROGRESS_STATUS.DONE,
    WALLET_PROGRESS_STATUS.FAILED,
    WALLET_PROGRESS_STATUS.SKIPPED,
  ]
    .filter((status) => mapCount[status])
    .map((status) => `${mapCount[status]} ${status}`);

  const walletText = listWallet.length === 1 ? "wallet" : "wallets";
  const listSentence = [
    `${[`${finishedCount} of ${listWallet.length} ${walletText}`, ...listCount].join(", ")}.`,
  ];
  if (runningCount > 0) {
    listSentence.push(
      `${runningCount} still in progress when it stopped, check them before you try again.`,
    );
  }
  if (waitingCount > 0) {
    listSentence.push(`${waitingCount} not started.`);
  }
  return `${getToolDisplayName(toolName)}: ${listSentence.join(" ")}`;
};

/**
 * Runs a swap or a transfer for many wallets and shows the progress in the chat.
 * After Stop no new wallet starts, the ones that already started finish.
 */
export const runWallets = async (
  option: IRunWalletsOption,
): Promise<IRunWalletsResult> => {
  const { toolContext, toolName, runId, signal, chain, runWallet } = option;
  const { listWalletAddress, maxAtOnce, isOneAtATimePerWallet } = option;
  const walletLock = new AsyncLock();
  // kept here, because the next agent run puts its own functions in the context
  const onToolProgress = toolContext?.onToolProgress;
  const onWalletRunStopped = toolContext?.onWalletRunStopped;

  const startedAt = Date.now();
  const listWallet: IWalletProgress[] = listWalletAddress.map(
    (walletAddress) => ({
      walletAddress,
      status: WALLET_PROGRESS_STATUS.WAITING,
    }),
  );
  const mapResult = new Map<number, IWalletResult>();
  let nextIndex = 0;
  let isStopping = false;
  let isActive = true;

  const getStopState = (): TOOL_STOP_STATE | undefined => {
    if (!isStopping && !signal?.aborted) {
      return undefined;
    }
    return isActive ? TOOL_STOP_STATE.STOPPING : TOOL_STOP_STATE.STOPPED;
  };
  const sendProgress = () => {
    if (runId) {
      onToolProgress?.(runId, {
        chain,
        startedAt,
        stopState: getStopState(),
        listWallet: listWallet.map((wallet) => ({ ...wallet })),
      });
    }
  };
  const sendProgressLater = _.throttle(sendProgress, PROGRESS_STEP);

  toolContext?.addWalletRun({
    isActive: () => isActive,
    isStopping: () => isStopping,
    stop: () => {
      isStopping = true;
      sendProgress();
    },
    getReport: () => createReport(toolName, listWallet),
  });

  const runOne = async (index: number) => {
    listWallet[index].status = WALLET_PROGRESS_STATUS.RUNNING;
    sendProgressLater();

    let result: IWalletResult;
    try {
      result = await runWallet(index);
    } catch (err: any) {
      result = {
        wallet: listWalletAddress[index],
        amount: 0,
        txHash: null,
        error: extractErrorMessage(err),
        failureReason: SwapFailureReason.SWAP_EXECUTION_FAILED,
      };
    }

    mapResult.set(index, result);
    listWallet[index] = {
      walletAddress: listWalletAddress[index],
      status: getStatus(result),
      note: (result.error || result.note)?.slice(0, MAX_NOTE_LENGTH),
      txHash: result.txHash || undefined,
    };
    sendProgressLater();
  };

  const canStart = () => !isStopping && !signal?.aborted;

  // Two profiles can have the same wallet. Their swaps would get the same nonce
  // on EVM, so the second one starts after the first one ended
  const runAlone = (index: number) =>
    walletLock.acquire(listWalletAddress[index].toLowerCase(), async () => {
      // Stop can be pressed while it waits
      if (canStart()) {
        await runOne(index);
      }
    });

  const runNext = async (): Promise<void> => {
    while (nextIndex < listWallet.length && canStart()) {
      const index = nextIndex;
      nextIndex += 1;
      if (isOneAtATimePerWallet) {
        await runAlone(index);
      } else {
        await runOne(index);
      }
    }
  };
  await Promise.all(_.times(maxAtOnce, runNext));

  isActive = false;
  sendProgressLater.cancel();
  sendProgress();
  if (isStopping) {
    // buying again needs a new approval
    toolContext?.resetPlanState();
    onWalletRunStopped?.();
  }

  return {
    results: listWallet
      .map((_wallet, index) => mapResult.get(index))
      .filter((result): result is IWalletResult => Boolean(result)),
    notStartedCount: listWallet.length - mapResult.size,
  };
};

/**
 * Jupiter and Kyberswap refuse a request when too many come at once. It is safe to
 * try again: without a hash, nothing was sent.
 */
export const retryWhenBusy = async <
  Result extends [string | null, Error | null, ...unknown[]],
>(
  send: () => Promise<Result>,
): Promise<Result> => {
  let result = await send();
  for (const waitTime of LIST_WAIT_WHEN_BUSY) {
    const [txHash, err] = result;
    if (txHash || !BUSY_PATTERN.test(err?.message || "")) {
      return result;
    }
    await sleep(waitTime);
    result = await send();
  }
  return result;
};

// shows the reading of balances in the chat, only when it is slow
export const createReadProgress = ({
  toolContext,
  runId,
  chain,
  listWalletAddress,
}: Pick<
  IRunWalletsOption,
  "toolContext" | "runId" | "chain" | "listWalletAddress"
>) => {
  const onToolProgress = toolContext?.onToolProgress;
  const startedAt = Date.now();
  const setReadWallet = new Set<string>();
  let isShown = false;

  const sendProgress = (getWallet: (address: string) => IWalletProgress) => {
    if (runId && listWalletAddress.length >= MIN_WALLET_FOR_PROGRESS) {
      const progress: IToolProgress = {
        chain,
        startedAt,
        listWallet: listWalletAddress.map(getWallet),
      };
      onToolProgress?.(runId, progress);
    }
  };
  const sendReading = () => {
    sendProgress((walletAddress) => ({
      walletAddress,
      status: setReadWallet.has(walletAddress)
        ? WALLET_PROGRESS_STATUS.DONE
        : WALLET_PROGRESS_STATUS.RUNNING,
    }));
  };
  const timer = setTimeout(() => {
    isShown = true;
    sendReading();
  }, SLOW_READ);

  return {
    onRead: (listAddress: string[]) => {
      listAddress.forEach((address) => setReadWallet.add(address));
      if (isShown) {
        sendReading();
      }
    },
    finish: (getWallet?: (address: string) => IWalletProgress) => {
      clearTimeout(timer);
      if (isShown && getWallet) {
        sendProgress(getWallet);
      }
    },
  };
};

// example: 118000.4567 => "118,000", 0.00012345 => "0.0001235"
export const formatAmount = (amount: number): string =>
  amount.toLocaleString("en-US", {
    maximumSignificantDigits: amount >= 1000 ? 6 : 4,
  });
