import { MESSAGE } from "@/electron/constant";
import { sendToRenderer } from "@/electron/main";

// a new balance can take a few seconds to show up on the node
const WAIT_BEFORE_RELOAD = 5000;

type ISavedBalance = {
  amount: bigint; // raw number
  isOld: boolean; // must be read again, the panel shows it until then
};

const mapBalance = new Map<string, Map<string, ISavedBalance>>();
const setTradedWallet = new Set<string>();
let shownChainKey = "";
let shownCampaignId = 0;
let reloadTimer: ReturnType<typeof setTimeout> | null = null;

// call it before each load, it decides which balances are read again
export const prepareBalance = (
  chainKey: string,
  campaignId: number,
  isReload: boolean,
) => {
  if (chainKey !== shownChainKey || campaignId !== shownCampaignId) {
    mapBalance.clear();
    shownChainKey = chainKey;
    shownCampaignId = campaignId;
  }
  mapBalance.forEach((mapToken, walletAddress) => {
    if (isReload || setTradedWallet.has(walletAddress)) {
      mapToken.forEach((balance) => {
        balance.isOld = true;
      });
    }
  });
  setTradedWallet.clear();
};

export const hasBalance = (walletAddress: string): boolean =>
  mapBalance.has(walletAddress);

export const getAmount = (
  walletAddress: string,
  tokenAddress: string,
): bigint =>
  mapBalance.get(walletAddress)?.get(tokenAddress)?.amount || BigInt(0);

export const isReadNeeded = (
  walletAddress: string,
  tokenAddress: string,
): boolean => {
  const balance = mapBalance.get(walletAddress)?.get(tokenAddress);
  return !balance || balance.isOld;
};

export const saveBalance = (
  walletAddress: string,
  tokenAddress: string,
  amount: bigint,
) => {
  const mapToken =
    mapBalance.get(walletAddress) || new Map<string, ISavedBalance>();
  mapToken.set(tokenAddress, { amount, isOld: false });
  mapBalance.set(walletAddress, mapToken);
};

/**
 * Call it after a swap or a transfer. Only these wallets are read again.
 * Many trades in a row are collected and shown together.
 */
export const markWalletTraded = (
  chainKey: string,
  listWalletAddress: (string | undefined)[],
) => {
  const listShownWallet = listWalletAddress.filter(
    (address): address is string =>
      chainKey === shownChainKey && hasBalance(address || ""),
  );
  if (listShownWallet.length === 0) {
    return;
  }

  listShownWallet.forEach((address) => setTradedWallet.add(address));
  if (!reloadTimer) {
    reloadTimer = setTimeout(() => {
      reloadTimer = null;
      sendToRenderer(MESSAGE.WALLET_BALANCE_CHANGED);
    }, WAIT_BEFORE_RELOAD);
  }
};
