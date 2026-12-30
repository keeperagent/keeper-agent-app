import Big from "big.js";
import _ from "lodash";
import { ICampaignProfile, IWallet } from "@/electron/type";
import { decryptWallet } from "@/electron/service/wallet";
import { isEncryptedText } from "@/electron/service/encrypt";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { nodeEndpointDB } from "@/electron/database/nodeEndpoint";
import { ToolContext } from "@/electron/agentCore/toolContext";
import { AmountStrategy } from "../utils";

const setWaitingContext = new WeakSet<ToolContext>();

export type FundingOption = {
  balance: number; // raw total held in wallet
  balanceStr: string;
  available: number; // spendable amount — may be less than balance if a gas reserve is deducted
  availableStr: string;
  availableUsd: number;
  fetchFailed?: boolean;
};

export type FundingOptions = Partial<Record<string, FundingOption>>;

export type WalletBalanceInfo = {
  balance: number | null;
  balanceStr: string | null;
  available: number;
  availableStr: string | null;
  gasBalanceStr?: string | null;
  fundingTokenAddress: string | null;
  fundingTokenLabel: string | null;
  fundingOptions?: FundingOptions;
  error: string | null;
  failureReason?: SwapFailureReason;
};

export enum SwapFailureReason {
  INSUFFICIENT_BALANCE = "insufficient_balance",
  INSUFFICIENT_GAS_SOL = "insufficient_gas_sol",
  NO_SINGLE_FUNDING_TOKEN_COVERS_AMOUNT = "no_single_funding_token_covers_amount",
  BALANCE_FETCH_FAILED = "balance_fetch_failed",
  SWAP_EXECUTION_FAILED = "swap_execution_failed",
}

// Failure reasons that mean the wallet simply had no funds — treat as a skip, not an execution failure.
export const BALANCE_SKIP_REASONS = new Set<SwapFailureReason>([
  SwapFailureReason.INSUFFICIENT_BALANCE,
  SwapFailureReason.INSUFFICIENT_GAS_SOL,
  SwapFailureReason.NO_SINGLE_FUNDING_TOKEN_COVERS_AMOUNT,
]);

export const makeBalanceError = (
  error: string,
  failureReason: SwapFailureReason,
  overrides: Partial<WalletBalanceInfo> = {},
): WalletBalanceInfo => ({
  balance: null,
  balanceStr: null,
  available: 0,
  availableStr: null,
  fundingTokenAddress: null,
  fundingTokenLabel: null,
  error,
  failureReason,
  ...overrides,
});

export const getDefinedFundingOptions = (
  fundingOptions: FundingOptions,
): FundingOption[] =>
  Object.values(fundingOptions).filter(
    (option): option is FundingOption =>
      Boolean(option) && !option?.fetchFailed,
  );

export const getMaxAvailableFundingAmountUsd = (
  fundingOptions: FundingOptions,
): Big =>
  getDefinedFundingOptions(fundingOptions).reduce((currentMax, option) => {
    const optionAvailableUsdBig = new Big(option.availableUsd.toString());
    return optionAvailableUsdBig.gt(currentMax)
      ? optionAvailableUsdBig
      : currentMax;
  }, new Big(0));

export const selectFundingOptionForAmount = (
  fundingOptions: FundingOptions | undefined,
  plannedAmountUsd: Big,
  priorityAddresses: string[],
): { fundingTokenAddress: string; fundingOption: FundingOption } | null => {
  if (!fundingOptions) {
    return null;
  }

  const matchedAddress = priorityAddresses.find((address) => {
    const option = fundingOptions[address];
    if (!option) {
      return false;
    }
    return new Big(option.availableUsd.toString()).gte(plannedAmountUsd);
  });

  if (!matchedAddress) {
    return null;
  }

  return {
    fundingTokenAddress: matchedAddress,
    fundingOption: fundingOptions[matchedAddress]!,
  };
};

export const countByKey = <T>(
  items: T[],
  getKey: (item: T) => string | undefined,
): Record<string, number> =>
  items.reduce(
    (counts, item) => {
      const key = getKey(item);
      if (!key) {
        return counts;
      }
      counts[key] = (counts[key] || 0) + 1;
      return counts;
    },
    {} as Record<string, number>,
  );

export const computePlannedAmounts = ({
  count,
  isBuy,
  sellPercentageValue,
  balanceInfo,
  resolvedAmountStrategy,
  amount,
  maxAmount,
  minAmount,
  totalAmount,
}: {
  count: number;
  isBuy: boolean;
  sellPercentageValue: number | null;
  balanceInfo: Array<{ balance: number | null }>;
  resolvedAmountStrategy: AmountStrategy;
  amount: number;
  maxAmount: number;
  minAmount: number;
  totalAmount: number;
}): number[] => {
  if (!isBuy && sellPercentageValue !== null) {
    return balanceInfo.map(
      (balanceItem) =>
        ((balanceItem.balance || 0) * sellPercentageValue!) / 100,
    );
  }

  if (
    resolvedAmountStrategy === AmountStrategy.EQUAL_PER_WALLET ||
    !resolvedAmountStrategy
  ) {
    if (!amount || amount <= 0) {
      throw new Error("amount must be > 0 for EQUAL_PER_WALLET");
    }
    return Array(count).fill(amount);
  }

  if (resolvedAmountStrategy === AmountStrategy.RANDOM_PER_WALLET) {
    const effectiveMax = maxAmount || amount;
    if (!effectiveMax || effectiveMax <= 0) {
      throw new Error(
        "maxAmount (or amount) is required and must be > 0 for RANDOM_PER_WALLET strategy",
      );
    }
    const min = minAmount || 0;
    const max = Math.max(effectiveMax, min);
    if (max === min) {
      return Array(count).fill(min);
    }
    return Array.from({ length: count }, () => _.random(min, max, true));
  }

  if (resolvedAmountStrategy === AmountStrategy.TOTAL_SPLIT_RANDOM) {
    if (!totalAmount || totalAmount <= 0) {
      throw new Error("totalAmount must be > 0 for TOTAL_SPLIT_RANDOM");
    }
    const randomWeights = Array.from(
      { length: count },
      () => Math.random() || 0.0001,
    );
    const weightSum = _.sum(randomWeights);
    return randomWeights.map((weight) => (weight / weightSum) * totalAmount);
  }

  throw new Error(`Unknown amount strategy: ${resolvedAmountStrategy}`);
};

const LIST_NO_COIN = ["", "USD", "AUTO"];

/**
 * Stops a buy with a coin that the tool does not know. Without this, "buy with 50 JUP"
 * looks like a buy without a coin name, and it spends $50 of SOL.
 */
export const checkPayCoin = (
  symbol: string | null | undefined,
  address: string | null | undefined,
  listSupported: string[],
) => {
  const coinName = (symbol || "").trim();
  if (address?.trim() || LIST_NO_COIN.includes(coinName.toUpperCase())) {
    return;
  }
  throw new Error(
    `"${coinName}" is not supported as the coin to pay with. Supported: ${listSupported.join(", ")}. Nothing was sent. ` +
      "Tell the user, do not try again with another coin.",
  );
};

export const resolveSellPercentage = (
  sellPercentage: "all" | "half" | number,
): number => {
  if (sellPercentage === "all") {
    return 100;
  }
  if (sellPercentage === "half") {
    return 50;
  }
  return sellPercentage as number;
};

export const resolveAmountStrategy = ({
  amountStrategy,
  totalAmount,
  amount,
  maxAmount,
}: {
  amountStrategy: AmountStrategy | null | undefined;
  totalAmount: number;
  amount: number;
  maxAmount: number;
}): AmountStrategy => {
  if (totalAmount) {
    return AmountStrategy.TOTAL_SPLIT_RANDOM;
  }
  if (!amountStrategy) {
    if (amount) {
      return AmountStrategy.EQUAL_PER_WALLET;
    }
    if (maxAmount) {
      return AmountStrategy.RANDOM_PER_WALLET;
    }
  }
  return amountStrategy || AmountStrategy.EQUAL_PER_WALLET;
};

export const resolveNodeProviders = async (
  nodeEndpointGroupId: number | undefined,
): Promise<string[]> => {
  if (!nodeEndpointGroupId) {
    throw new Error(
      "nodeEndpointGroupId is required. Please provide it from context or specify it explicitly.",
    );
  }

  const [listNodeEndpoint, errList] =
    await nodeEndpointDB.getListNodeEndpointByGroupId(nodeEndpointGroupId);
  if (errList) {
    throw errList;
  }

  const listNodeProvider =
    listNodeEndpoint?.map((node) => node?.endpoint || "").filter(Boolean) || [];
  if (!listNodeProvider.length) {
    throw new Error(
      "The configured node endpoint group has no active endpoints.",
    );
  }

  return listNodeProvider;
};

const isWalletLocked = (wallet: IWallet, decryptedWallet: IWallet): boolean => {
  const listField = ["address", "phrase", "privateKey"] as const;
  return listField.some((field) => {
    const decryptedText = decryptedWallet[field];
    return (
      isEncryptedText(wallet[field]) &&
      (!decryptedText || isEncryptedText(decryptedText))
    );
  });
};

/**
 * Decrypts the wallets for the agent, and stops when the key is missing or wrong.
 * The agent shows this error to the user, so it says what to do next.
 */
export const decryptListWallet = (
  listWallet: IWallet[],
  encryptKey?: string,
): IWallet[] => {
  const listDecryptedWallet = listWallet.map((wallet) =>
    decryptWallet(wallet, encryptKey),
  );
  const lockedCount = listWallet.filter((wallet, index) =>
    isWalletLocked(wallet, listDecryptedWallet[index]),
  ).length;
  if (lockedCount === 0) {
    return listDecryptedWallet;
  }

  const walletCount = `${lockedCount} of ${listWallet.length} wallet(s)`;
  if (!encryptKey) {
    throw new Error(
      `Missing encrypt key: ${walletCount} are encrypted. Nothing was sent. The user must enter the encrypt key in the "Agent settings" panel, then ask again.`,
    );
  }
  throw new Error(
    `Wrong encrypt key: it can't decrypt ${walletCount}. Nothing was sent. The user must enter the correct encrypt key in the "Agent settings" panel, then ask again.`,
  );
};

const getListWallet = (listProfile: ICampaignProfile[]): IWallet[] =>
  listProfile
    .map((profile) => profile?.wallet)
    .filter((wallet): wallet is IWallet => Boolean(wallet));

export const decryptWalletOfProfiles = (
  listProfile: ICampaignProfile[],
  encryptKey?: string,
): IWallet[] => decryptListWallet(getListWallet(listProfile), encryptKey);

const NO_ACTIVE_WALLET_ERROR =
  "The chosen wallets are not active. Turn them on in the campaign first.";

// the chosen profiles, without the ones that are turned off in the campaign
export const getActiveProfiles = async ({
  campaignId,
  isAllWallet,
  listProfileIds,
}: {
  campaignId: number;
  isAllWallet: boolean;
  listProfileIds: number[];
}): Promise<ICampaignProfile[]> => {
  if (!isAllWallet && !listProfileIds.length) {
    throw new Error(
      "listCampaignProfileId is required when isAllWallet is false",
    );
  }

  const [listProfile, err] = await campaignProfileDB.getAllProfileOfCampaign(
    campaignId,
    true,
  );
  if (err) {
    throw err;
  }

  const listActiveProfile = (listProfile || []).filter(
    (profile) => isAllWallet || listProfileIds.includes(profile.id!),
  );
  if (!listActiveProfile.length) {
    throw new Error(NO_ACTIVE_WALLET_ERROR);
  }
  return listActiveProfile;
};

export const resolveWalletsFromCampaign = async ({
  campaignId,
  isAllWallet,
  listProfileIds,
  encryptKey,
}: {
  campaignId: number | undefined;
  isAllWallet: boolean;
  listProfileIds: number[];
  encryptKey: string;
}): Promise<IWallet[]> => {
  if (!campaignId) {
    throw new Error(
      "campaignId is required. Please provide it from context or specify it explicitly.",
    );
  }

  const listProfile = await getActiveProfiles({
    campaignId,
    isAllWallet,
    listProfileIds,
  });

  return decryptWalletOfProfiles(listProfile, encryptKey);
};

export const askApproval = async (
  toolContext: ToolContext,
  text: string,
  signal?: AbortSignal,
): Promise<boolean> => {
  if (!toolContext.requestPlanApproval) {
    return false;
  }
  if (setWaitingContext.has(toolContext)) {
    throw new Error(
      "Another transaction is waiting for the user's approval. Nothing was sent.",
    );
  }
  setWaitingContext.add(toolContext);
  const isApproved = await toolContext
    .requestPlanApproval(text)
    .finally(() => setWaitingContext.delete(toolContext));
  return isApproved && !signal?.aborted;
};
