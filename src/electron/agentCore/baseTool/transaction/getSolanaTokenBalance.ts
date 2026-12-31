import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import _ from "lodash";
import { PublicKey } from "@solana/web3.js";
import { CHAIN_TYPE, SOL_MINT_ADDRESS } from "@/electron/constant";
import { safeStringify } from "@/electron/agentCore/utils";
import { nodeEndpointDB } from "@/electron/database/nodeEndpoint";
import { nodeEndpointGroupDB } from "@/electron/database/nodeEndpointGroup";
import {
  NATIVE_TOKEN_ADDRESS,
  SOLANA_CHAIN_KEY,
} from "@/electron/service/walletBalance/config";
import { readFreshBalance } from "@/electron/service/walletBalance/freshBalance";
import { IWallet, WALLET_PROGRESS_STATUS } from "@/electron/type";
import { ToolContext } from "@/electron/agentCore/toolContext";
import { TOOL_KEYS } from "@/electron/constant";
import { logEveryWhere } from "@/electron/service/util";
import { isValidSolanaAddress } from "../utils";
import { decryptWalletOfProfiles, getActiveProfiles } from "./utils";
import { createReadProgress, formatAmount } from "./walletRun";

const DEFAULT_TOP_N = 5;
const DEFAULT_MAX_WALLETS_IN_RESPONSE = 50;

const resolveNodeProviders = async (
  nodeEndpointGroupId?: number,
): Promise<string[]> => {
  if (nodeEndpointGroupId) {
    const [listNodeEndpoint, errList] =
      await nodeEndpointDB.getListNodeEndpointByGroupId(nodeEndpointGroupId);
    if (errList) throw errList;
    return (
      listNodeEndpoint?.map((node) => node?.endpoint || "")?.filter(Boolean) ||
      []
    );
  }

  const [groupsRes, errGroups] =
    await nodeEndpointGroupDB.getListNodeEndpointGroup(
      1,
      5,
      undefined,
      CHAIN_TYPE.SOLANA,
    );
  if (errGroups) {
    throw errGroups;
  }
  const solanaGroup = groupsRes?.data?.[0];
  if (!solanaGroup?.id) {
    throw new Error(
      "No Solana node endpoint group found. Please configure one in Node Endpoints settings.",
    );
  }

  const [listNodeEndpoint, errList] =
    await nodeEndpointDB.getListNodeEndpointByGroupId(solanaGroup.id);
  if (errList) throw errList;
  return (
    listNodeEndpoint?.map((node) => node?.endpoint || "")?.filter(Boolean) || []
  );
};

export const getSolanaTokenBalanceTool = (toolContext?: ToolContext) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.GET_SOLANA_TOKEN_BALANCE,
    description:
      "Get SOL or SPL token balance for any Solana wallet address. Only tokenAddress and walletAddresses are needed — do NOT ask for campaignId, nodeEndpointGroupId, or encryptKey. Read-only, no confirmation needed.",
    schema: z.object({
      tokenAddress: z
        .string()
        .describe(
          'SPL mint address, never a name. Empty = SOL. "WSOL" = wrapped SOL, only when the user asks for WSOL. For the token chosen in the chat, pass its address.',
        ),
      walletAddresses: z
        .array(z.string())
        .nullish()
        .describe(
          "Solana wallet addresses to query, or null/undefined to use campaign context",
        ),
    }),
    func: async (
      { tokenAddress: tokenAddressParam, walletAddresses },
      runManager,
    ) => {
      const effectiveEncryptKey = toolContext?.encryptKey;
      const effectiveCampaignId = toolContext?.campaignId;

      // Resolve node providers — fall back to first Solana group in DB
      const listNodeProvider = await resolveNodeProviders(
        toolContext?.nodeEndpointGroupId,
      );
      if (!listNodeProvider.length) {
        throw new Error(
          "The configured node endpoint group has no active endpoints",
        );
      }

      // Resolve wallets — schema walletAddresses takes priority over campaign context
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

      // Validate wallet addresses are valid Solana addresses
      const invalidWallets = wallets.filter((wallet) => {
        if (!wallet?.address) {
          return true;
        }
        try {
          new PublicKey(wallet.address);
          return false;
        } catch {
          return true;
        }
      });

      if (invalidWallets.length > 0) {
        const invalidAddresses = invalidWallets
          .map((w) => w?.address || "unknown")
          .slice(0, 3)
          .join(", ");
        throw new Error(
          `Invalid Solana wallet addresses. Found ${invalidWallets.length} invalid wallet(s): ${invalidAddresses}${
            invalidWallets.length > 3 ? "..." : ""
          }`,
        );
      }

      // empty is always SOL, not the token chosen in the chat
      const trimmedTokenAddress = tokenAddressParam?.trim() || "";
      const isWrappedSol = trimmedTokenAddress.toUpperCase() === "WSOL";
      // a click on SOL in the balance panel gives the address of wrapped SOL,
      // so only the name "WSOL" reads the wrapped one
      const isNative =
        !trimmedTokenAddress ||
        trimmedTokenAddress.toUpperCase() === "SOL" ||
        trimmedTokenAddress === SOL_MINT_ADDRESS;
      let resolvedTokenAddress = trimmedTokenAddress;
      if (isNative) {
        resolvedTokenAddress = "";
      } else if (isWrappedSol) {
        resolvedTokenAddress = SOL_MINT_ADDRESS;
      }
      const balanceAddress = resolvedTokenAddress || NATIVE_TOKEN_ADDRESS;
      if (resolvedTokenAddress && !isValidSolanaAddress(resolvedTokenAddress)) {
        throw new Error(`Invalid token mint address: ${resolvedTokenAddress}`);
      }

      const listWalletAddress = wallets.map((wallet) => wallet.address || "");
      const readProgress = createReadProgress({
        toolContext,
        runId: runManager?.runId,
        chain: SOLANA_CHAIN_KEY,
        listWalletAddress,
      });
      const freshBalance = await readFreshBalance({
        chainKey: SOLANA_CHAIN_KEY,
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
        throw new Error(
          `${balanceAddress} is not a token on ${SOLANA_CHAIN_KEY}`,
        );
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

      const successful = results.filter((result) => !result.error);
      const totalBalance = successful.reduce(
        (sum, result) => sum + result.balance,
        0,
      );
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

      const maxBalances = Math.max(
        1,
        Math.min(DEFAULT_MAX_WALLETS_IN_RESPONSE, results.length),
      );
      const balancesSample = results.slice(0, maxBalances);
      const omittedCount = Math.max(0, results.length - maxBalances);

      const toolResult = safeStringify({
        chain: "Solana",
        token: isWrappedSol ? "WSOL" : resolvedTokenAddress || "SOL",
        tokenType: resolvedTokenAddress ? "SPL" : "SOL",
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
        message: `[get_solana_token_balance] result: ${toolResult}`,
      });
      return toolResult;
    },
  });
