import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import Big from "big.js";
import _ from "lodash";
import { TOOL_KEYS } from "@/electron/constant";
import { Pumpfun } from "@/electron/simulator/category/onchain/pumpfun";
import { safeStringify } from "@/electron/agentCore/utils";
import { logEveryWhere } from "@/electron/service/util";
import {
  NATIVE_TOKEN_ADDRESS,
  SOLANA_CHAIN_KEY,
} from "@/electron/service/walletBalance/config";
import { readFreshBalance } from "@/electron/service/walletBalance/freshBalance";
import { ToolContext } from "@/electron/agentCore/toolContext";
import { isValidSolanaAddress } from "../utils";
import {
  askApproval,
  decryptWalletOfProfiles,
  getActiveProfiles,
  resolveNodeProviders,
} from "./utils";
import {
  ILaunchWallet,
  chooseLaunchWallet,
  createLaunchText,
  getNeededSol,
} from "./launchPlan";

// the selected wallets with their SOL balance, the oldest first
const getListLaunchWallet = async (
  toolContext: ToolContext,
  listEndpoint: string[],
): Promise<ILaunchWallet[]> => {
  const listProfile = await getActiveProfiles({
    campaignId: toolContext.campaignId!,
    isAllWallet: toolContext.isAllWallet || false,
    listProfileIds: toolContext.listCampaignProfileId || [],
  });
  const listProfileWithWallet = _.sortBy(
    listProfile.filter((profile) => profile.wallet),
    "id",
  );
  const listWallet = decryptWalletOfProfiles(
    listProfileWithWallet,
    toolContext.encryptKey,
  )
    .map((wallet, index) => ({
      wallet,
      address: wallet.address || "",
      name: listProfileWithWallet[index].name,
    }))
    .filter(
      ({ wallet, address }) =>
        Boolean(wallet.privateKey) && isValidSolanaAddress(address),
    );
  if (listWallet.length === 0) {
    throw new Error(
      "No selected wallet is a Solana wallet with a private key. Nothing was sent.",
    );
  }

  const freshBalance = await readFreshBalance({
    chainKey: SOLANA_CHAIN_KEY,
    listEndpoint,
    listWalletAddress: listWallet.map(({ address }) => address),
    listTokenAddress: [NATIVE_TOKEN_ADDRESS],
  });
  return listWallet.map((launchWallet) => {
    const solAmount = freshBalance.getAmount(
      launchWallet.address,
      NATIVE_TOKEN_ADDRESS,
    );
    if (solAmount === null) {
      throw new Error("The node endpoint did not answer. Nothing was sent.");
    }
    return { ...launchWallet, sol: new Big(solAmount) };
  });
};

export const launchPumpfunTokenTool = (toolContext?: ToolContext) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.LAUNCH_PUMPFUN_TOKEN,
    description: `Launch a new token on Pump.fun (Solana only).
ONLY use when chainKey from context is "solana". Uses one wallet: the first selected wallet with enough SOL.
It shows the user an approval card with the wallet and the token, waits for the answer, then launches. Do not ask for approval before it.
Required: tokenName, symbol. If imageUrl omitted, the first image in the user's attached files is used.
Optional: imageUrl (URL or local file path), description, twitter, telegram, website, buyAmountSol, slippagePercentage, unitLimit, unitPrice, enableCashback.`,
    schema: z.object({
      tokenName: z
        .string()
        .min(1, "tokenName is required")
        .describe("Token name"),
      symbol: z
        .string()
        .min(1, "symbol is required")
        .describe("Token symbol/ticker"),
      imageUrl: z
        .string()
        .describe(
          "URL or local file path to token image. Pass empty string to use the first image in attached files.",
        ),
      description: z
        .string()
        .describe("Token description. Pass empty string if none."),
      twitter: z
        .string()
        .describe("Twitter handle or URL. Pass empty string if none."),
      telegram: z
        .string()
        .describe("Telegram group or URL. Pass empty string if none."),
      website: z.string().describe("Website URL. Pass empty string if none."),
      buyAmountSol: z
        .number()
        .nonnegative()
        .describe(
          "SOL to buy immediately after launch. Pass 0 to skip initial buy.",
        ),
      slippagePercentage: z
        .number()
        .nonnegative()
        .describe("Slippage % for the initial buy. Pass 0 for default."),
      unitLimit: z.string().describe("Gas limit (default: '300000')."),
      unitPrice: z
        .string()
        .describe("Gas price in microLamports (default: '100')."),
      enableCashback: z
        .boolean()
        .optional()
        .describe(
          "Lets traders of this token earn volume-based cashback rewards from Pump.fun. Does not change the creator fee. Default false.",
        ),
    }),
    func: async (
      {
        tokenName,
        symbol,
        imageUrl,
        description,
        twitter,
        telegram,
        website,
        buyAmountSol,
        slippagePercentage,
        unitLimit,
        unitPrice,
        enableCashback,
      },
      _runManager,
      config,
    ) => {
      // Resolve image: use provided imageUrl or first image from attached files
      let effectiveImageUrl = imageUrl?.trim() || "";
      if (!effectiveImageUrl && toolContext?.attachedFiles?.length) {
        const firstImage = toolContext.attachedFiles.find(
          (f) => (f.type || "").toLowerCase() === "image",
        );
        if (firstImage?.filePath) effectiveImageUrl = firstImage.filePath;
      }
      if (!effectiveImageUrl) {
        throw new Error(
          "imageUrl is required for token launch. Please provide an image URL/path or attach an image to your message.",
        );
      }

      // Validate chain is Solana
      if (
        !toolContext?.chainKey ||
        toolContext.chainKey.toLowerCase() !== "solana"
      ) {
        throw new Error(
          "Token launches on Pump.fun are only supported on Solana blockchain. Please switch to Solana chain in the app first, then try again.",
        );
      }

      if (!toolContext.campaignId) {
        throw new Error(
          "campaignId is required. Please provide it from context or specify it explicitly.",
        );
      }

      const listEndpoint = await resolveNodeProviders(
        toolContext.nodeEndpointGroupId,
      );
      const listLaunchWallet = await getListLaunchWallet(
        toolContext,
        listEndpoint,
      );
      const launchWallet = chooseLaunchWallet(
        listLaunchWallet,
        getNeededSol(buyAmountSol, unitLimit, unitPrice),
      );

      if (!toolContext.autoApprove) {
        const launchText = createLaunchText(
          {
            tokenName,
            symbol,
            imageUrl: effectiveImageUrl,
            description,
            twitter,
            telegram,
            website,
            buyAmountSol,
            enableCashback,
          },
          launchWallet,
        );
        const isApproved = await askApproval(
          toolContext,
          launchText,
          config?.signal,
        );
        if (!isApproved) {
          return safeStringify({
            status: "rejected",
            error:
              "The user did not approve the launch. Nothing was sent. Do not try again.",
          });
        }
      }

      const pumpfun = new Pumpfun();
      const [txHash, tokenAddress, error] = await pumpfun.createToken(
        launchWallet.wallet.privateKey!,
        listEndpoint,
        {
          name: tokenName,
          sleep: 0,
          tokenName,
          symbol,
          imageUrl: effectiveImageUrl,
          description,
          twitter,
          telegram,
          website,
          buyAmountSol: buyAmountSol?.toString(),
          slippagePercentage,
          unitLimit,
          unitPrice,
          enableCashback,
        },
      );

      if (txHash) {
        toolContext.resetPlanState();
      }
      if (error) {
        throw error;
      }

      const toolResult = safeStringify({
        success: true,
        tokenName,
        symbol,
        tokenAddress,
        transactionHash: txHash,
        wallet: launchWallet.address,
      });

      logEveryWhere({
        message: `[launch_pumpfun_token] tool result: ${toolResult}`,
      });
      return toolResult;
    },
  });
