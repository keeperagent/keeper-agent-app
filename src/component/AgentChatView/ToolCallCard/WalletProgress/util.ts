import _ from "lodash";
import {
  IToolProgress,
  IWalletProgress,
  WALLET_PROGRESS_STATUS,
} from "@/electron/type";

const MIN_WORKED_WALLET = 3;
const ONE_MINUTE = 60 * 1000;
const MIN_WALLET_SHOWN = 2;

const FINISHED_STATUS = [
  WALLET_PROGRESS_STATUS.DONE,
  WALLET_PROGRESS_STATUS.FAILED,
  WALLET_PROGRESS_STATUS.SKIPPED,
];

const STATUS_ORDER = [
  WALLET_PROGRESS_STATUS.FAILED,
  WALLET_PROGRESS_STATUS.RUNNING,
  WALLET_PROGRESS_STATUS.DONE,
  WALLET_PROGRESS_STATUS.SKIPPED,
  WALLET_PROGRESS_STATUS.WAITING,
];

export type IProgressCount = {
  total: number;
  finished: number;
  done: number;
  failed: number;
  skipped: number;
};

// one wallet needs no progress bar
export const hasProgressBar = (progress?: IToolProgress): boolean =>
  (progress?.listWallet.length || 0) >= MIN_WALLET_SHOWN;

export const countProgress = (
  listWallet: IWalletProgress[],
): IProgressCount => {
  const mapCount = _.countBy(listWallet, "status");
  return {
    total: listWallet.length,
    finished: _.sumBy(FINISHED_STATUS, (status) => mapCount[status] || 0),
    done: mapCount[WALLET_PROGRESS_STATUS.DONE] || 0,
    failed: mapCount[WALLET_PROGRESS_STATUS.FAILED] || 0,
    skipped: mapCount[WALLET_PROGRESS_STATUS.SKIPPED] || 0,
  };
};

export const sortWallet = (listWallet: IWalletProgress[]): IWalletProgress[] =>
  _.sortBy(listWallet, (wallet) => STATUS_ORDER.indexOf(wallet.status));

/**
 * Example: "~40s", "~4 min". Empty text when it is too early to know.
 * Skipped wallets take almost no time, so they don't count: 10 swaps in 16s and
 * 190 wallets left => 1.6s x 190 => "~6 min"
 */
export const getTimeLeft = (
  { total, finished, done, failed }: IProgressCount,
  elapsedMs: number,
): string => {
  const workedCount = done + failed;
  if (workedCount < MIN_WORKED_WALLET || finished >= total) {
    return "";
  }
  const timeLeft = (elapsedMs / workedCount) * (total - finished);
  if (timeLeft < ONE_MINUTE) {
    return `~${Math.max(1, Math.ceil(timeLeft / 1000))}s`;
  }
  return `~${Math.ceil(timeLeft / ONE_MINUTE)} min`;
};
