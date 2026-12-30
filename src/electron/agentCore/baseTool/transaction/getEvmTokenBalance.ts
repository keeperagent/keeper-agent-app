import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import _ from "lodash";
import { ethers } from "ethers";
import {
  KYBERSWAP_CHAIN_KEY,
  MAP_CHAIN_KEY_TO_NATIVE_SYMBOL,
} from "@/electron/constant";
import {
  safeStringify,
  capitalizeFirstLetter,
} from "@/electron/agentCore/utils";
import { nodeEndpointDB } from "@/electron/database/nodeEndpoint";
import { nodeEndpointGroupDB } from "@/electron/database/nodeEndpointGroup";
import { NATIVE_TOKEN_ADDRESS } from "@/electron/service/walletBalance/config";
import { readFreshBalance } from "@/electron/service/walletBalance/freshBalance";
import { IWallet, WALLET_PROGRESS_STATUS } from "@/electron/type";
import { ToolContext } from "@/electron/agentCore/toolContext";
import { TOOL_KEYS } from "@/electron/constant";
import { logEveryWhere } from "@/electron/service/util";
import { mapNativeTokenName } from "./swapOnKyberswap";
import { decryptWalletOfProfiles, getActiveProfiles } from "./utils";
import { createReadProgress, formatAmount } from "./walletRun";

const DEFAULT_TOP_N = 5;
const DEFAULT_MAX_WALLETS_IN_RESPONSE = 50;

const resolveEvmNodeProviders = async (
  chainKey: string,
  nodeEndpointGroupId?: number,
): Promise<string[]> => {
  let groupId = nodeEndpointGroupId;

  if (!groupId) {
    const resolvedId =
      await nodeEndpointGroupDB.resolveNodeEndpointGroupIdByChainKey(chainKey);
    if (!resolvedId) {
      throw new Error(
        `No EVM node endpoint group found for chain '${chainKey}'. Please configure one in Node Endpoints settings with an endpoint connected to that chain.`,
      );
    }
    groupId = resolvedId;
  }

  const [listNodeEndpoint, errList] =
    await nodeEndpointDB.getListNodeEndpointByGroupId(groupId);
  if (errList) {
    throw errList;
  }
  return (
    listNodeEndpoint?.map((node) => node?.endpoint || "")?.filter(Boolean) || []
  );
};

export const getEvmTokenBalanceTool = (toolContext?: ToolContext) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.GET_EVM_TOKEN_BALANCE,
    description:
      "Get native or ERC20 token balance for any EVM wallet address. Only tokenAddress, walletAddresses, and chainKey are needed — do NOT ask for campaignId, nodeEndpointGroupId, or encryptKey. EVM only — use get_solana_token_balance for Solana. Read-only, no confirmation needed.",
    schema: z.object({
      chainKey: z
        .string()
        .describe(
          "EVM chain key inferred from user message (e.g. 'ethereum', 'bsc', 'base'). Infer from context — never ask the user.",
        ),
      tokenAddress: z
        .string()
        .describe(
          "ERC20 address, never a name. Empty = the native coin (ETH, BNB...). For the token chosen in the chat, pass its address.",
        ),
      walletAddresses: z
        .array(z.string())
        .nullish()
        .describe(
          "EVM wallet addresses to query, or null/undefined to use campaign context",
        ),
    }),
    func: async (
      {
        chainKey: schemaChainKey,
        tokenAddress: tokenAddressParam,
        walletAddresses,
      },
      runManager,
    ) => {
      const resolvedChainKey = schemaChainKey || toolContext?.chainKey;
      const validChainKeys = Object.values(KYBERSWAP_CHAIN_KEY) as string[];
      if (!resolvedChainKey || !validChainKeys.includes(resolvedChainKey)) {
        return `Error: invalid or missing chainKey "${resolvedChainKey}". Valid values: ${validChainKeys.join(", ")}.`;
      }

      const chainKey = resolvedChainKey as KYBERSWAP_CHAIN_KEY;
      const effectiveEncryptKey = toolContext?.encryptKey;
      const effectiveCampaignId = toolContext?.campaignId;

      const isOtherChain =
        Boolean(toolContext?.chainKey) && toolContext?.chainKey !== chainKey;
      const listNodeProvider = await resolveEvmNodeProviders(
        chainKey,
        isOtherChain ? undefined : toolContext?.nodeEndpointGroupId,
      );
      if (!listNodeProvider.length) {
        throw new Error(
          "The configured node endpoint group has no active endpoints",
        );
      }

      let wallets: IWallet[] = [];

      if (walletAddresses && walletAddresses.length > 0) {
        wallets = walletAddresses.map((address) => ({ address }));
      } else {
        if (!effectiveCampaignId) {
          throw new Error(
            "Either walletAddresses or campaignId (via context) is required.",
          );
        }

        const profiles = await getActiveProfiles({
          campaignId: effectiveCampaignId,
          isAllWallet: toolContext?.isAllWallet || false,
          listProfileIds: toolContext?.listCampaignProfileId || [],
        });

        wallets = decryptWalletOfProfiles(profiles, effectiveEncryptKey);
      }

      if (!wallets.length) {
        throw new Error("No wallets found");
      }

      // Validate wallet addresses are valid EVM addresses
      const invalidWallets = wallets.filter((wallet) => {
        if (!wallet?.address) return true;
        return !ethers.utils.isAddress(wallet.address);
      });

      if (invalidWallets.length > 0) {
        const invalidAddresses = invalidWallets
          .map((w) => w?.address || "unknown")
          .slice(0, 3)
          .join(", ");
        throw new Error(
          `Invalid wallet addresses detected for EVM chain (${chainKey}). Found ${
            invalidWallets.length
          } invalid wallet(s): ${invalidAddresses}${
            invalidWallets.length > 3 ? "..." : ""
          }. Please check if you selected wallets on the correct chain (${chainKey}). You may have forgotten to switch chains after working on Solana.`,
        );
      }

      // Empty is always the native coin, not the token chosen in the chat
      const trimmedTokenAddress = tokenAddressParam?.trim() || "";
      const nativeTokenName = mapNativeTokenName[chainKey] || "native";
      const isNative = [
        "",
        "NATIVE",
        nativeTokenName,
        MAP_CHAIN_KEY_TO_NATIVE_SYMBOL[chainKey],
      ].includes(trimmedTokenAddress.toUpperCase());
      if (!isNative && !ethers.utils.isAddress(trimmedTokenAddress)) {
        throw new Error(
          `"${trimmedTokenAddress}" is not a token address. Pass the ERC20 address, or ask the user for it.`,
        );
      }
      const resolvedTokenAddress = isNative ? "" : trimmedTokenAddress;

      const balanceAddress = resolvedTokenAddress || NATIVE_TOKEN_ADDRESS;
      const listWalletAddress = wallets.map((wallet) => wallet.address || "");
      const readProgress = createReadProgress({
        toolContext,
        runId: runManager?.runId,
        chain: chainKey,
        listWalletAddress,
      });
      const freshBalance = await readFreshBalance({
        chainKey: chainKey,
        listEndpoint: listNodeProvider,
        listWalletAddress,
        listTokenAddress: [balanceAddress],
        onRead: readProgress.onRead,
      }).catch((err: any) => {
        readProgress.finish();
        throw err;
      });
      const token = freshBalance.getToken(balanceAddress);
      if (!token) {
        readProgress.finish();
        throw new Error(`${balanceAddress} is not a token on ${chainKey}`);
      }

      const results = listWalletAddress.map((walletAddress) => {
        const amount = freshBalance.getAmount(walletAddress, balanceAddress);
        return {
          wallet: walletAddress,
          balance: Number(amount || 0),
          ...(amount === null && { error: "The node endpoint did not answer" }),
        };
      });
      const mapResult = _.keyBy(results, "wallet");
      readProgress.finish((walletAddress) => {
        const { balance, error } = mapResult[walletAddress];
        return {
          walletAddress,
          status: error
            ? WALLET_PROGRESS_STATUS.FAILED
            : WALLET_PROGRESS_STATUS.DONE,
          note: error || `${formatAmount(balance)} ${token.symbol || "token"}`,
        };
      });

      const successful = results.filter((r) => !r.error);
      const totalBalance = successful.reduce((sum, r) => sum + r.balance, 0);
      const sortedDesc = [...successful].sort(
        (a, b) => (b.balance || 0) - (a.balance || 0),
      );
      const sortedAsc = [...successful].sort(
        (a, b) => (a.balance || 0) - (b.balance || 0),
      );

      const highest = sortedDesc[0] || null;
      const lowest = sortedAsc[0] || null;

      const topWallets = sortedDesc.slice(0, DEFAULT_TOP_N);
      const lowestWallets = sortedAsc.slice(0, DEFAULT_TOP_N);

      // Clamp balances returned to avoid flooding UI
      const maxBalances = Math.max(
        1,
        Math.min(DEFAULT_MAX_WALLETS_IN_RESPONSE, results.length),
      );
      const balancesSample = results.slice(0, maxBalances);
      const omittedCount = Math.max(0, results.length - maxBalances);

      const evmResult = safeStringify({
        chain: capitalizeFirstLetter(chainKey),
        token: resolvedTokenAddress || nativeTokenName,
        tokenType: resolvedTokenAddress ? "ERC20" : nativeTokenName,
        walletCount: wallets.length,
        totalBalance,
        highest,
        lowest,
        topWallets,
        lowestWallets,
        balances: balancesSample,
        omittedCount,
      });
      logEveryWhere({
        message: `[get_evm_token_balance] result: ${evmResult}`,
      });
      return evmResult;
    },
  });
