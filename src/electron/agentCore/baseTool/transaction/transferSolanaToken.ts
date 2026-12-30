import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import Big from "big.js";
import _ from "lodash";
import {
  AccountInfo,
  Connection,
  PublicKey,
  SystemProgram,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import {
  SOL_MINT_ADDRESS,
  TOKEN_TYPE,
  TOOL_KEYS,
  USD1_MINT_ADDRESS_ON_SOLANA,
  USDC_MINT_ADDRESS_ON_SOLANA,
  USDT_MINT_ADDRESS_ON_SOLANA,
  WALLET_ACTIVITY_ACTION_TYPE,
  WALLET_ACTIVITY_SOURCE,
} from "@/electron/constant";
import { IWallet } from "@/electron/type";
import { safeStringify } from "@/electron/agentCore/utils";
import { SolanaProvider } from "@/electron/simulator/category/onchain/solana";
import { logEveryWhere } from "@/electron/service/util";
import { recordActivity } from "@/electron/service/walletActivity";
import {
  NATIVE_TOKEN_ADDRESS,
  SOLANA_CHAIN_KEY,
} from "@/electron/service/walletBalance/config";
import { readFreshBalance } from "@/electron/service/walletBalance/freshBalance";
import { askNode } from "@/electron/service/walletBalance/util";
import { ToolContext } from "@/electron/agentCore/toolContext";
import { extractErrorMessage, isValidSolanaAddress } from "../utils";
import {
  askApproval,
  decryptWalletOfProfiles,
  getActiveProfiles,
  resolveNodeProviders,
} from "./utils";
import {
  ITransferBalance,
  ITransferItem,
  ITransferWallet,
  TransferAmountType,
  cleanText,
  createTransferPlan,
  createTransferText,
  getItemNote,
  getTotalAmount,
} from "./transferPlan";
import { IWalletResult, MAX_SWAP_AT_ONCE, runWallets } from "./walletRun";

const TRANSFER_TIMEOUT = 90000; // ms
const MAX_ACCOUNT_PER_REQUEST = 100;
const NODE_ERROR = "The node endpoint did not answer. Nothing was sent.";

const mapSymbolToMint: Record<string, string> = {
  USDC: USDC_MINT_ADDRESS_ON_SOLANA,
  USDT: USDT_MINT_ADDRESS_ON_SOLANA,
  USD1: USD1_MINT_ADDRESS_ON_SOLANA,
};

type ICampaignWallet = ITransferWallet & { wallet: IWallet };

// empty for SOL
const resolveMintAddress = (token: string): string => {
  const text = token.trim();
  if (!text || text.toUpperCase() === "SOL" || text === SOL_MINT_ADDRESS) {
    return "";
  }
  const mintAddress = mapSymbolToMint[text.toUpperCase()] || text;
  if (!isValidSolanaAddress(mintAddress)) {
    throw new Error(
      `Invalid token mint address: ${text}. Ask the user for the token address.`,
    );
  }
  return mintAddress;
};

const getCampaignWallet = async (
  toolContext: ToolContext,
): Promise<{ listAll: ICampaignWallet[]; listSelected: ICampaignWallet[] }> => {
  const listProfile = await getActiveProfiles({
    campaignId: toolContext.campaignId!,
    isAllWallet: true,
    listProfileIds: [],
  });
  const listProfileWithWallet = listProfile.filter((profile) => profile.wallet);
  const listWallet = decryptWalletOfProfiles(
    listProfileWithWallet,
    toolContext.encryptKey,
  );
  const listItem = listWallet.map((wallet, index) => ({
    wallet,
    address: wallet.address || "",
    name: listProfileWithWallet[index].name,
    profileId: listProfileWithWallet[index].id!,
  }));
  const listSelectedId = toolContext.listCampaignProfileId || [];

  // two profiles can use the same wallet, it must send or receive only once
  return {
    listAll: _.uniqBy(listItem, "address"),
    listSelected: _.uniqBy(
      listItem.filter(
        ({ profileId }) =>
          toolContext.isAllWallet || listSelectedId.includes(profileId),
      ),
      "address",
    ),
  };
};

// @text is an address or the name of a profile
const findCampaignWallet = (
  text: string,
  listAll: ICampaignWallet[],
): ICampaignWallet | undefined => {
  const walletOfAddress = listAll.find(({ address }) => address === text);
  if (walletOfAddress || isValidSolanaAddress(text)) {
    return walletOfAddress;
  }
  const listFound = listAll.filter(
    ({ name }) => name?.trim().toLowerCase() === text.toLowerCase(),
  );
  if (listFound.length > 1) {
    throw new Error(
      `${listFound.length} wallets have the name "${text}". Ask the user for the address. Nothing was sent.`,
    );
  }
  return listFound[0];
};

// money can leave the campaign only to an address that the user typed in the desktop chat
const checkOutsideAddress = (address: string, toolContext: ToolContext) => {
  if (!isValidSolanaAddress(address)) {
    throw new Error(
      `"${address}" is not a Solana address or a wallet name of this campaign. Nothing was sent.`,
    );
  }
  if (toolContext.autoApprove || !toolContext.requestPlanApproval) {
    throw new Error(
      `${address} is not in this campaign. Sending to an outside address only works in the desktop chat. Nothing was sent.`,
    );
  }
  if (!toolContext.isTypedAddress(address)) {
    throw new Error(
      `${address} is not in this campaign, and the user did not type it in this chat. Ask the user to send the full address in the chat. Nothing was sent.`,
    );
  }
};

const readListAccount = async (
  solanaProvider: SolanaProvider,
  listEndpoint: string[],
  listAddress: PublicKey[],
): Promise<(AccountInfo<Buffer> | null)[]> => {
  const listAccount: (AccountInfo<Buffer> | null)[] = [];
  for (const listBatch of _.chunk(listAddress, MAX_ACCOUNT_PER_REQUEST)) {
    const listResult = await askNode<
      Connection,
      (AccountInfo<Buffer> | null)[]
    >(
      () => solanaProvider.getNextProvider(listEndpoint),
      (provider) => provider.getMultipleAccountsInfo(listBatch, "confirmed"),
    );
    listAccount.push(...listResult);
  }
  return listAccount;
};

// tokens and programs have an address too, money sent there is lost
const checkReceiverIsWallet = async (
  address: string,
  readAccount: (
    listAddress: PublicKey[],
  ) => Promise<(AccountInfo<Buffer> | null)[]>,
) => {
  const publicKey = new PublicKey(address);
  const [account] = await readAccount([publicKey]);
  const isWallet =
    PublicKey.isOnCurve(publicKey.toBytes()) &&
    (!account || account.owner.equals(SystemProgram.programId));
  if (!isWallet) {
    throw new Error(
      `${address} is a token or a program, not a wallet. Nothing was sent.`,
    );
  }
};

const transferSchema = {
  tokenAddress: z
    .string()
    .describe("SPL mint address, or 'USDC', 'USDT', 'USD1'. Empty for SOL."),
  fromWallet: z
    .string()
    .describe(
      "Sender: full address or profile name, exactly as the user wrote it. Empty = the selected wallets of the chat.",
    ),
  toWallet: z
    .string()
    .describe(
      "Receiver: full address or profile name, exactly as the user wrote it. Empty = each of the selected wallets of the chat.",
    ),
  amountType: z
    .nativeEnum(TransferAmountType)
    .describe(
      "TOTAL: amount is the sum of the whole transfer. Use it for 'transfer 10 USDC to X', also when many wallets are selected. " +
        "PER_WALLET: each wallet sends or gets this amount. Only when the user says 'each', 'every' or 'per wallet'. " +
        "ALL: the full balance, to one receiver. " +
        "RANDOM_PER_WALLET: random between minAmount and maxAmount, from one wallet to the selected wallets.",
    ),
  amount: z
    .number()
    .min(0)
    .describe(
      "Amount of the token, not USD. For TOTAL and PER_WALLET, else 0.",
    ),
  minAmount: z.number().min(0).describe("RANDOM_PER_WALLET only, else 0."),
  maxAmount: z.number().min(0).describe("RANDOM_PER_WALLET only, else 0."),
};

export const transferSolanaTokenTool = (toolContext?: ToolContext) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.TRANSFER_SOLANA_TOKEN,
    description:
      "Transfer SOL or an SPL token on Solana: one wallet → any address, one wallet → the selected wallets, or the selected wallets → one address. " +
      "It reads the balances, shows the user an approval card with the exact transfer, waits for the answer, then sends. Do not ask for approval before it.",
    schema: z.object(transferSchema),
    func: async (
      {
        tokenAddress,
        fromWallet,
        toWallet,
        amountType,
        amount,
        minAmount,
        maxAmount,
      },
      runManager,
      config,
    ) => {
      if (!toolContext?.campaignId) {
        throw new Error(
          "campaignId is required. Please provide it from context or specify it explicitly.",
        );
      }
      if (toolContext.chainKey?.toLowerCase() !== SOLANA_CHAIN_KEY) {
        throw new Error(
          `Transfers only work on Solana. Current chain: ${toolContext.chainKey || "unknown"}. Nothing was sent.`,
        );
      }

      const mintAddress = resolveMintAddress(tokenAddress);
      const isNative = !mintAddress;
      const fromText = fromWallet.trim();
      const toText = toWallet.trim();
      if (!fromText && !toText) {
        throw new Error(
          "fromWallet or toWallet is required. Ask the user which wallet sends or receives. Nothing was sent.",
        );
      }

      const listEndpoint = await resolveNodeProviders(
        toolContext.nodeEndpointGroupId,
      );
      const { listAll, listSelected } = await getCampaignWallet(toolContext);

      const sender = fromText
        ? findCampaignWallet(fromText, listAll)
        : undefined;
      if (fromText && !sender) {
        throw new Error(
          `The sender "${fromText}" is not an active wallet of this campaign. Nothing was sent.`,
        );
      }
      let receiver: ITransferWallet | undefined = toText
        ? findCampaignWallet(toText, listAll)
        : undefined;
      if (toText && !receiver) {
        checkOutsideAddress(toText, toolContext);
        receiver = { address: toText, isOutside: true };
      }

      const listFrom = (sender ? [sender] : listSelected).filter(
        ({ address }) => address !== receiver?.address,
      );
      const listTo = (receiver ? [receiver] : listSelected).filter(
        ({ address }) => address !== sender?.address,
      );
      if (listFrom.length === 0 || listTo.length === 0) {
        throw new Error(
          "There is no other wallet to transfer with. The user must select more wallets, or the sender and the receiver are the same. Nothing was sent.",
        );
      }
      const listInvalid = [...listFrom, ...listTo].filter(
        ({ address }) => !isValidSolanaAddress(address),
      );
      if (listInvalid.length > 0) {
        throw new Error(
          `${listInvalid.length} wallet(s) are not Solana wallets. Please check the selected wallets. Nothing was sent.`,
        );
      }
      const mapWallet = _.keyBy(listAll, "address");
      if (
        listFrom.some(({ address }) => !mapWallet[address].wallet.privateKey)
      ) {
        throw new Error(
          "A sender does not have a private key. Nothing was sent.",
        );
      }

      const solanaProvider = new SolanaProvider();
      const readAccount = (listAddress: PublicKey[]) =>
        readListAccount(solanaProvider, listEndpoint, listAddress);
      if (receiver?.isOutside) {
        await checkReceiverIsWallet(receiver.address, readAccount);
      }

      const balanceAddress = mintAddress || NATIVE_TOKEN_ADDRESS;
      const freshBalance = await readFreshBalance({
        chainKey: SOLANA_CHAIN_KEY,
        listEndpoint,
        listWalletAddress: listFrom.map(({ address }) => address),
        listTokenAddress: _.uniq([NATIVE_TOKEN_ADDRESS, balanceAddress]),
      });
      const token = freshBalance.getToken(balanceAddress);
      if (!token) {
        throw new Error(
          `${mintAddress} is not a token on Solana. Nothing was sent.`,
        );
      }
      const symbol = cleanText(token.symbol) || "token";
      const mapBalance: Record<string, ITransferBalance> = {};
      listFrom.forEach(({ address }) => {
        const tokenAmount = freshBalance.getAmount(address, balanceAddress);
        const solAmount = freshBalance.getAmount(address, NATIVE_TOKEN_ADDRESS);
        if (tokenAmount === null || solAmount === null) {
          throw new Error(NODE_ERROR);
        }
        mapBalance[address] = {
          token: new Big(tokenAmount),
          sol: new Big(solAmount),
        };
      });

      const setNewAccount = new Set<string>();
      if (!isNative) {
        const listAccount = await readAccount(
          listTo.map(({ address }) =>
            getAssociatedTokenAddressSync(
              new PublicKey(mintAddress),
              new PublicKey(address),
              false,
              new PublicKey(token.tokenProgram || TOKEN_PROGRAM_ID),
            ),
          ),
        );
        listTo.forEach(({ address }, index) => {
          if (!listAccount[index]) {
            setNewAccount.add(address);
          }
        });
      }

      const plan = createTransferPlan({
        amountType,
        amount,
        minAmount,
        maxAmount,
        listFrom,
        listTo,
        isNative,
        symbol,
        decimals: token.decimals || 0,
        mapBalance,
        setNewAccount,
      });
      const { listItem, noFeeCount } = plan;

      if (toolContext.requestPlanApproval && !toolContext.autoApprove) {
        const isApproved = await askApproval(
          toolContext,
          createTransferText(plan, symbol, mintAddress),
          config?.signal,
        );
        if (!isApproved) {
          return safeStringify({
            status: "rejected",
            error:
              "The user rejected the transfer. Nothing was sent. Do not try again.",
          });
        }
      }

      const sendItem = async (index: number): Promise<IWalletResult> => {
        const item = listItem[index];
        const { wallet } = mapWallet[item.from.address];
        const result = {
          wallet: item.from.address,
          amount: Number(item.amount),
        };
        try {
          const [txHash, , err] = await solanaProvider.transferToken(
            wallet.privateKey!,
            item.to.address,
            isNative ? TOKEN_TYPE.NATIVE_TOKEN : TOKEN_TYPE.SOLANA_TOKEN,
            mintAddress,
            item.amount,
            listEndpoint,
            TRANSFER_TIMEOUT,
            "",
            "",
          );
          if (err || !txHash) {
            return {
              ...result,
              txHash,
              error: err ? extractErrorMessage(err) : "The transfer failed",
            };
          }

          await recordActivity(
            {
              walletId: wallet.id,
              walletGroupId: wallet.groupId,
              walletAddress: item.from.address,
              chain: SOLANA_CHAIN_KEY,
              txHash,
              actionType: WALLET_ACTIVITY_ACTION_TYPE.TRANSFER,
              source: WALLET_ACTIVITY_SOURCE.AGENT,
              receiverAddress: item.to.address,
              token0Address: mintAddress || undefined,
              token0Symbol: token.symbol,
              token0Amount: item.amount,
            },
            { isToken0Native: isNative },
          );
          return { ...result, txHash, note: getItemNote(item, symbol) };
        } catch (err: any) {
          return { ...result, txHash: null, error: extractErrorMessage(err) };
        }
      };

      // the first sender opens the account of the receiver, the others must wait for it
      const isOneByOne = listFrom.length === 1 || setNewAccount.size > 0;
      const { results, notStartedCount } = await runWallets({
        toolContext,
        toolName: TOOL_KEYS.TRANSFER_SOLANA_TOKEN,
        runId: runManager?.runId,
        signal: config?.signal,
        chain: SOLANA_CHAIN_KEY,
        // the card shows the side with many wallets
        listWalletAddress: listItem.map(({ from, to }) =>
          listFrom.length === 1 ? to.address : from.address,
        ),
        maxAtOnce: isOneByOne ? 1 : MAX_SWAP_AT_ONCE,
        runWallet: sendItem,
      });
      toolContext.resetPlanState();

      // wallets start in order, so the results are the first items of the plan
      const listResult = results.map((result, index) => ({
        from: listItem[index].from.address,
        to: listItem[index].to.address,
        amount: listItem[index].amount,
        txHash: result.txHash,
        ...(result.error && { error: result.error }),
      }));
      const listDone = listItem.filter(
        (_item: ITransferItem, index) =>
          results[index]?.txHash && !results[index]?.error,
      );
      const listFailed = listResult.filter((result) => result.error);
      const isMaybeSent = listFailed.some((result) => result.txHash);

      const toolResult = safeStringify({
        chain: "Solana",
        token: mintAddress || "SOL",
        symbol,
        summary: {
          total: listItem.length,
          successCount: listDone.length,
          failedCount: listFailed.length,
          ...(noFeeCount > 0 && { noSolForFeeCount: noFeeCount }),
          ...(notStartedCount > 0 && { notStartedCount }),
          totalTransferred: getTotalAmount(listDone),
        },
        ...(isMaybeSent && {
          note: "Some failed transfers have a tx hash. They may still arrive. Do not send them again, tell the user to check the hash.",
        }),
        ...(listItem.length <= 5
          ? { results: listResult }
          : listFailed.length > 0 && { failures: listFailed }),
      });
      logEveryWhere({
        message: `[transfer_solana_token] tool result: ${toolResult}`,
      });
      return toolResult;
    },
  });
