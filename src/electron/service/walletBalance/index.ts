/**
 * How the app reads wallet balances:
 *
 *  WORKFLOW step          AGENT TOOLS                AGENT CHAT panel
 *  "Get wallet balance"   balance / swap /           total balance
 *        │                transfer / launch                │
 *        │                      │                          │
 *  getWalletBalance       readFreshBalance           loadWalletBalance
 *  1 wallet, 1 token            │                    (this file + memory + USD price)
 *        │                      └────────────┬─────────────┘
 *        │                            readListBalance
 *        │                            many wallets × many tokens
 *        │                                   │
 *        │                      EVM: Multicall3, 300 per request
 *        │                      Solana: getMultipleAccounts, 100 per request
 *        └─────────────────┬─────────────────┘
 *                   node endpoints (with their request limit)
 */
import _ from "lodash";
import Big from "big.js";
import {
  CHAIN_TYPE,
  SOL_MINT_ADDRESS,
  WALLET_BALANCE_STATUS,
} from "@/electron/constant";
import type { IpcGetWalletBalancePayload } from "@/electron/ipcTypes";
import {
  ITokenBalance,
  ITokenInfo,
  IWallet,
  IWalletBalance,
} from "@/electron/type";
import { campaignDB } from "@/electron/database/campaign";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { nodeEndpointDB } from "@/electron/database/nodeEndpoint";
import { nodeEndpointGroupDB } from "@/electron/database/nodeEndpointGroup";
import { tokenInfoDB } from "@/electron/database/tokenInfo";
import { walletDB } from "@/electron/database/wallet";
import { walletActivityDB } from "@/electron/database/walletActivity";
import { isEncryptedText } from "@/electron/encryptedText";
import { encryptionService } from "../encrypt";
import {
  NATIVE_TOKEN_ADDRESS,
  SOLANA_CHAIN_KEY,
  formatTokenAddress,
  getListMainToken,
  getWrappedCoinAddress,
} from "./config";
import { readListBalance } from "./freshBalance";
import { getSavedPrice, loadTokenPrice } from "./price";
import { createNativeToken, createReader, getChainId } from "./reader";
import {
  getAmount,
  hasBalance,
  isReadNeeded,
  prepareBalance,
  saveBalance,
} from "./store";
import { getListToken } from "./tokenInfo";
import { IBalanceReader } from "./type";

const FIRST_LOAD_WALLET = 50;
const MAX_TRADED_TOKEN = 20;
const MAX_TOKEN_IN_LIST = 5;
const PROGRESS_STEP = 300; // ms

type IOnProgress = (balance: IWalletBalance) => void;

type ILoadState = {
  chainKey: string;
  listWalletAddress: string[]; // the wallets to show
  walletCount: number; // all chosen wallets
  listToken: ITokenInfo[];
  isTokenComplete: boolean; // false: some tokens are unknown, so no wallet is complete
};

// a new load stops the old one
let currentLoadId = 0;

const createEmptyBalance = (
  status: WALLET_BALANCE_STATUS,
  walletCount: number,
): IWalletBalance => ({
  status,
  walletCount,
  shownWalletCount: 0,
  loadedWalletCount: 0,
  isLoading: false,
  totalUsdValue: null,
  listToken: [],
  otherToken: { count: 0, usdValue: null },
});

const getListEndpoint = async (
  chainKey: string,
  nodeEndpointGroupId: number | null,
): Promise<string[]> => {
  let groupId = nodeEndpointGroupId;
  if (!groupId && chainKey === SOLANA_CHAIN_KEY) {
    const [groupRes] = await nodeEndpointGroupDB.getListNodeEndpointGroup(
      1,
      1,
      undefined,
      CHAIN_TYPE.SOLANA,
    );
    groupId = groupRes?.data?.[0]?.id || null;
  } else if (!groupId) {
    groupId =
      await nodeEndpointGroupDB.resolveNodeEndpointGroupIdByChainKey(chainKey);
  }
  if (!groupId) {
    return [];
  }

  const [listEndpoint] = await nodeEndpointDB.getListEndpointUrl(groupId);
  return listEndpoint;
};

// empty text when the key can't open the address
const getWalletAddress = (wallet: IWallet, encryptKey: string): string => {
  const address = wallet.address || "";
  if (!isEncryptedText(address)) {
    return address;
  }
  return encryptKey ? encryptionService.decryptData(address, encryptKey) : "";
};

// example: "0xabc, 0xdef\n0xabc" => ["0xabc", "0xdef"]
const parseListTokenAddress = (text: string): string[] =>
  text.split(/[\s,;]+/).filter(Boolean);

const getListTokenAddress = async (
  chainKey: string,
  campaignId: number,
  listWalletId: number[],
  reader: IBalanceReader,
): Promise<string[]> => {
  const [listTraded] = await walletActivityDB.getListTradedToken(
    listWalletId,
    chainKey,
    MAX_TRADED_TOKEN,
  );
  const [tokenText] = await campaignDB.getListTokenAddress(campaignId);
  const listAddress = [
    ...getListMainToken(chainKey),
    ...(listTraded || []),
    ...parseListTokenAddress(tokenText || ""),
  ]
    .filter((address) => reader.isValidAddress(address))
    .map((address) => formatTokenAddress(address, chainKey));
  return _.uniq(listAddress);
};

const getTokenUsdValue = (
  chainKey: string,
  token: ITokenInfo,
  amount: Big,
): number | null => {
  const priceAddress =
    token.address === NATIVE_TOKEN_ADDRESS
      ? getWrappedCoinAddress(chainKey)
      : token.address;
  const usdPrice = getSavedPrice(chainKey, priceAddress);
  return usdPrice === null ? null : amount.times(usdPrice).toNumber();
};

// null when no token has a price
const sumUsdValue = (listToken: ITokenBalance[]): number | null => {
  const listPriced = listToken.filter((token) => token.usdValue !== null);
  return listPriced.length > 0
    ? _.sumBy(listPriced, (token) => token.usdValue || 0)
    : null;
};

/**
 * The address to choose in the chat when the user clicks a token.
 * The coin of an EVM chain has no address. On Solana, SOL and WSOL use the same one.
 */
const getClickAddress = (chainKey: string, token: ITokenInfo): string => {
  if (token.address !== NATIVE_TOKEN_ADDRESS) {
    return token.address;
  }
  return chainKey === SOLANA_CHAIN_KEY ? SOL_MINT_ADDRESS : "";
};

const getTokenBalance = (
  state: ILoadState,
  token: ITokenInfo,
): ITokenBalance => {
  const { chainKey, listWalletAddress } = state;
  const rawAmount = listWalletAddress.reduce(
    (total, walletAddress) => total + getAmount(walletAddress, token.address),
    BigInt(0),
  );
  const amount = new Big(rawAmount.toString()).div(
    new Big(10).pow(token.decimals || 0),
  );
  return {
    id: token.address,
    chainKey,
    tokenAddress: getClickAddress(chainKey, token),
    symbol: token.symbol || `${token.address.slice(0, 6)}...`,
    amount: amount.toFixed(),
    usdValue: getTokenUsdValue(chainKey, token, amount),
  };
};

const getBalanceSummary = (
  state: ILoadState,
  isLoading: boolean,
): IWalletBalance => {
  const { listWalletAddress, listToken, isTokenComplete } = state;
  const listTokenBalance = _.orderBy(
    listToken
      .map((token) => getTokenBalance(state, token))
      .filter((token) => Number(token.amount) > 0),
    [(token) => (token.usdValue === null ? -1 : token.usdValue)],
    ["desc"],
  );
  const listOther = listTokenBalance.slice(MAX_TOKEN_IN_LIST);
  const listLoadedWallet = listWalletAddress.filter(
    (walletAddress) =>
      isTokenComplete &&
      !listToken.some((token) => isReadNeeded(walletAddress, token.address)),
  );

  return {
    status: WALLET_BALANCE_STATUS.OK,
    walletCount: state.walletCount,
    shownWalletCount: listWalletAddress.length,
    loadedWalletCount: listLoadedWallet.length,
    isLoading,
    totalUsdValue: listWalletAddress.some(hasBalance)
      ? sumUsdValue(listTokenBalance) || 0
      : null,
    listToken: listTokenBalance.slice(0, MAX_TOKEN_IN_LIST),
    otherToken: { count: listOther.length, usdValue: sumUsdValue(listOther) },
  };
};

/**
 * Add up the balance of the chosen wallets. Only new wallets, new tokens and wallets
 * that traded are read from the chain, the other numbers are still in memory.
 * @isReload: read everything again
 * @onProgress is called many times, the last one has isLoading = false
 */
export const loadWalletBalance = async (
  option: IpcGetWalletBalancePayload,
  onProgress: IOnProgress,
): Promise<void> => {
  const { chainKey, campaignId, isLoadAll, isReload } = option;
  currentLoadId += 1;
  const loadId = currentLoadId;
  const isStopped = () => loadId !== currentLoadId;

  const [listWalletId, walletIdError] =
    await campaignProfileDB.getListWalletIdOfCampaign(
      campaignId,
      option.isAllWallet,
      option.listCampaignProfileId,
    );
  if (!listWalletId || walletIdError) {
    throw walletIdError || new Error("Can not get wallets");
  }
  const [listWallet, walletError] =
    await walletDB.getListWalletAddress(listWalletId);
  if (!listWallet || walletError) {
    throw walletError || new Error("Can not get wallets");
  }

  const mapWallet = _.keyBy(listWallet, "id");
  const listRawAddress = listWalletId
    .map((walletId) => mapWallet[walletId])
    .filter((wallet) => Boolean(wallet?.address))
    .map((wallet) => getWalletAddress(wallet, option.encryptKey));
  if (listRawAddress.some((address) => !address)) {
    onProgress(
      createEmptyBalance(WALLET_BALANCE_STATUS.LOCKED, listRawAddress.length),
    );
    return;
  }

  const listEndpoint = await getListEndpoint(
    chainKey,
    option.nodeEndpointGroupId,
  );
  const reader = createReader(chainKey, listEndpoint);
  const listAddress = _.uniq(
    listRawAddress
      .filter((address) => reader.isValidAddress(address))
      .map((address) => formatTokenAddress(address, chainKey)),
  );
  if (listAddress.length === 0) {
    onProgress(createEmptyBalance(WALLET_BALANCE_STATUS.OK, 0));
    return;
  }
  if (listEndpoint.length === 0) {
    onProgress(
      createEmptyBalance(WALLET_BALANCE_STATUS.NO_NODE, listAddress.length),
    );
    return;
  }

  if (isReload) {
    await tokenInfoDB.deleteNotToken();
  }
  const listTokenAddress = await getListTokenAddress(
    chainKey,
    campaignId,
    listWalletId,
    reader,
  );
  const [{ listToken, isComplete }] = await Promise.all([
    getListToken(getChainId(chainKey), listTokenAddress, reader),
    loadTokenPrice(chainKey, listTokenAddress),
  ]);
  if (isStopped()) {
    return;
  }

  const listAllToken = [createNativeToken(chainKey), ...listToken];
  const listWalletAddress = isLoadAll
    ? listAddress
    : listAddress.slice(0, FIRST_LOAD_WALLET);
  prepareBalance(chainKey, campaignId, isReload);
  // after a trade the old numbers stay on screen, so it does not look like loading
  const isLoadingShown = isReload || !listWalletAddress.every(hasBalance);
  const listItem = listWalletAddress.flatMap((walletAddress) =>
    listAllToken
      .filter((token) => isReadNeeded(walletAddress, token.address))
      .map((token) => ({ walletAddress, token })),
  );

  const state: ILoadState = {
    chainKey,
    listWalletAddress,
    walletCount: listAddress.length,
    listToken: listAllToken,
    isTokenComplete: isComplete,
  };
  if (isLoadingShown) {
    onProgress(getBalanceSummary(state, true));
  }

  const showProgress = _.throttle(
    () => {
      if (!isStopped()) {
        onProgress(getBalanceSummary(state, true));
      }
    },
    PROGRESS_STEP,
    { leading: false },
  );
  await readListBalance({
    reader,
    listItem,
    isStopped,
    onRead: (listBatchItem, listAmount) => {
      listBatchItem.forEach(({ walletAddress, token }, index) => {
        const amount = listAmount[index];
        if (typeof amount === "bigint") {
          saveBalance(walletAddress, token.address, amount);
        }
      });
      if (isLoadingShown) {
        showProgress();
      }
    },
  });
  showProgress.cancel();

  if (!isStopped()) {
    onProgress(getBalanceSummary(state, false));
  }
};
