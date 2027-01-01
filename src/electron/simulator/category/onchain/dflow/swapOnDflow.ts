import Big from "big.js";
import { AxiosProxyConfig } from "axios";
import { Connection, Keypair, VersionedTransaction } from "@solana/web3.js";
import { logEveryWhere } from "@/electron/service/util";
import type { IStructuredLogPayload, IJupiterSwapInput } from "@/electron/type";
import { SolanaProvider } from "@/electron/simulator/category/onchain/solana";
import { getKeypairFromPrivateKey } from "@/electron/simulator/category/onchain/util";
import { runManySwaps } from "@/electron/simulator/category/onchain/transaction/manySwaps";
import { checkPriceImpact } from "@/electron/simulator/category/onchain/transaction/priceImpact";
import { sendSolanaTransaction } from "@/electron/simulator/category/onchain/transaction/solana";
import {
  getFeeAccount,
  getPlatformFee,
} from "@/electron/simulator/category/onchain/jupiter/swapOnJupiter";
import { buildJupiterTransaction } from "@/electron/simulator/category/onchain/jupiter/transaction";
import {
  SOL_MINT_ADDRESS,
  USDC_MINT_ADDRESS_ON_SOLANA,
  USDT_MINT_ADDRESS_ON_SOLANA,
} from "@/electron/constant";
import { DflowClient, IDflowFee } from "./client";
import { toSwapBuild } from "./build";

type IPrepareInput = {
  connection: Connection;
  swapInput: IJupiterSwapInput; // amount in raw units
  wallet: Keypair;
  apiKey: string;
  feeLamports: string; // SOL fee when the swap sells SOL, else "0"
  totalAmount: string; // amount before the fee
  logInfo: IStructuredLogPayload;
  proxy?: AxiosProxyConfig;
};

type IPreparedSwap = {
  transaction: VersionedTransaction;
  outAmount: string;
  lastValidBlockHeight: number;
};

// Same order as getFeeAccount, example: USDC -> BONK pays on "inputMint"
const getDflowFee = (swapInput: IJupiterSwapInput): IDflowFee | null => {
  const feeAccount = getFeeAccount(swapInput);
  if (!feeAccount) {
    return null;
  }
  const feeTokenAddress = [
    USDC_MINT_ADDRESS_ON_SOLANA,
    USDT_MINT_ADDRESS_ON_SOLANA,
  ].find((tokenAddress) =>
    [swapInput.inputTokenAddress, swapInput.outputTokenAddress].includes(
      tokenAddress,
    ),
  );
  return {
    feeAccount,
    mode:
      feeTokenAddress === swapInput.inputTokenAddress
        ? "inputMint"
        : "outputMint",
  };
};

// a transaction has at most 1232 bytes, web3.js throws a RangeError above that
const isTooLargeError = (err: any): boolean =>
  err instanceof RangeError || Boolean(err?.message?.includes("too large"));

export class SwapOnDflow {
  private listNodeEndpoint: string[];
  private listDflowApiKey: string[];
  private provider: SolanaProvider;
  private dflowClient: DflowClient;
  private currentDflowApiKeyIndex: number;

  constructor(
    listNodeEndpoint: string[],
    listDflowApiKey: string[],
    solanaProvider: SolanaProvider,
  ) {
    this.listNodeEndpoint = listNodeEndpoint;
    this.listDflowApiKey = listDflowApiKey;
    this.provider = solanaProvider;
    this.dflowClient = new DflowClient();
    this.currentDflowApiKeyIndex = 0;
  }

  private getDflowApiKey = (): string => {
    this.currentDflowApiKeyIndex =
      (this.currentDflowApiKeyIndex + 1) % this.listDflowApiKey.length;
    return this.listDflowApiKey[this.currentDflowApiKeyIndex];
  };

  swapLikeBuyBot = async (
    swapInput: IJupiterSwapInput,
    privateKey: string,
    numberOfTransaction: number,
    timeout: number,
    logInfo: IStructuredLogPayload,
    proxy?: AxiosProxyConfig,
  ): Promise<[string[], Error | null]> => {
    const startTime = new Date().getTime();
    const [wallet, errWallet] = getKeypairFromPrivateKey(privateKey);
    if (!wallet || errWallet) {
      return [[], errWallet];
    }

    const [listHash, err] = await runManySwaps(numberOfTransaction, (index) =>
      this.swap(swapInput, wallet, timeout, logInfo, proxy, index),
    );

    const endTime = new Date().getTime();
    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Executing DFlow trade with Wallet ${wallet?.publicKey.toBase58()}, all ${numberOfTransaction} transaction done, take: ${
        (endTime - startTime) / 1000
      } seconds`,
    });
    return [listHash, err];
  };

  swapNormal = async (
    swapInput: IJupiterSwapInput,
    privateKey: string,
    timeout: number,
    logInfo: IStructuredLogPayload,
    proxy?: AxiosProxyConfig,
  ): Promise<[string | null, Error | null, string | null]> => {
    const [wallet, errWallet] = getKeypairFromPrivateKey(privateKey);
    if (!wallet || errWallet) {
      return [null, errWallet, null];
    }
    return this.swap(swapInput, wallet, timeout, logInfo, proxy);
  };

  // Quote, steps and simulated transaction. Nothing is sent here
  private prepareSwap = async (
    input: IPrepareInput,
    onlyDirectRoutes: boolean,
  ): Promise<IPreparedSwap> => {
    const { connection, swapInput, wallet, apiKey, logInfo, proxy } = input;
    const isFromSol = swapInput.inputTokenAddress === SOL_MINT_ADDRESS;
    const isToSol = swapInput.outputTokenAddress === SOL_MINT_ADDRESS;
    const fee = getDflowFee(swapInput);
    const shouldGetSolValue = !isFromSol && !isToSol && !fee;

    const [[quote, errQuote], [solValue]] = await Promise.all([
      this.dflowClient.getQuote(
        swapInput,
        apiKey,
        fee,
        onlyDirectRoutes,
        proxy,
      ),
      shouldGetSolValue
        ? this.dflowClient.getSolValue(
            swapInput.inputTokenAddress,
            input.totalAmount,
            apiKey,
            proxy,
          )
        : [null],
    ]);
    if (errQuote || !quote) {
      throw Error(
        "Swap on DFlow error, can not get quote " + errQuote?.message,
      );
    }

    let feeLamports = input.feeLamports;
    let outAmount = quote.outAmount;
    if (isToSol) {
      feeLamports = getPlatformFee(outAmount);
      outAmount = new Big(outAmount).minus(feeLamports).toFixed();
    } else if (solValue) {
      feeLamports = getPlatformFee(solValue);
    }

    const priceImpactPercentage = quote.priceImpactPct
      ? Math.abs(Number(quote.priceImpactPct) * 100)
      : NaN;
    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Executing DFlow trade for wallet ${wallet.publicKey.toBase58()} with price impact: ${priceImpactPercentage}%, slippage: ${
        quote.slippageBps / 100
      }%`,
    });
    const priceImpactErr = checkPriceImpact(
      "DFlow",
      priceImpactPercentage,
      swapInput.maxPriceImpactPercentage,
    );
    if (priceImpactErr) {
      throw priceImpactErr;
    }

    const [instructions, errInstructions] =
      await this.dflowClient.getSwapInstructions(
        quote,
        wallet.publicKey.toBase58(),
        fee?.feeAccount || null,
        apiKey,
        proxy,
      );
    if (errInstructions || !instructions) {
      throw Error(
        "Swap on DFlow error, can not get transaction " +
          errInstructions?.message,
      );
    }

    const build = await toSwapBuild(connection, quote, instructions);
    const transaction = await buildJupiterTransaction({
      connection,
      build,
      wallet: wallet.publicKey,
      feeLamports,
      maxPriorityFee: Number(swapInput.pritorityFeeMicroLamport || 0),
    });
    return {
      transaction,
      outAmount,
      lastValidBlockHeight: build.blockhashWithMetadata.lastValidBlockHeight,
    };
  };

  private swap = async (
    swapInput: IJupiterSwapInput,
    wallet: Keypair,
    timeout: number,
    logInfo: IStructuredLogPayload,
    proxy?: AxiosProxyConfig,
    swapIndex: number = 0,
  ): Promise<[string | null, Error | null, string | null]> => {
    const [provider, , errProvider] = this.provider.getNextProvider(
      this.listNodeEndpoint,
    );
    if (!provider || errProvider) {
      return [
        null,
        Error("can not get provider " + errProvider?.message),
        null,
      ];
    }

    const decimals = await this.provider.getTokenDecimal(
      swapInput.inputTokenAddress,
      provider,
    );

    // convert readable amount to raw amount
    swapInput = {
      ...swapInput,
      inputTokenDecimals: decimals,
    };
    // Convert readable amount to raw units and ensure it is an integer (no decimals)
    swapInput = {
      ...swapInput,
      amount: new Big(swapInput.amount)
        .mul(Math.pow(10, swapInput.inputTokenDecimals))
        .round(0, Big.roundDown)
        // two equal swaps are one transaction for the network, so each one differs by one unit
        .minus(swapIndex)
        .toFixed(),
    };

    const apiKey = this.getDflowApiKey();
    if (!apiKey) {
      return [
        null,
        Error("DFlow API key is not found, please set it in the Settings page"),
        null,
      ];
    }

    const totalAmount = swapInput.amount;
    let feeLamports = "0";
    if (swapInput.inputTokenAddress === SOL_MINT_ADDRESS) {
      // the fee is a part of the amount, so the user never spends more than it
      feeLamports = getPlatformFee(totalAmount);
      swapInput = {
        ...swapInput,
        amount: new Big(totalAmount).minus(feeLamports).toFixed(),
      };
    }

    const prepareInput: IPrepareInput = {
      connection: provider,
      swapInput,
      wallet,
      apiKey,
      feeLamports,
      totalAmount,
      logInfo,
      proxy,
    };
    let prepared: IPreparedSwap;
    try {
      try {
        prepared = await this.prepareSwap(prepareInput, false);
      } catch (err: any) {
        if (!isTooLargeError(err)) {
          throw err;
        }
        // a direct route has fewer accounts, so the transaction is smaller
        prepared = await this.prepareSwap(prepareInput, true);
      }
    } catch (err: any) {
      if (isTooLargeError(err)) {
        return [
          null,
          Error("Swap on DFlow error, the transaction is too large"),
          null,
        ];
      }
      return [null, err, null];
    }

    const { transaction, outAmount, lastValidBlockHeight } = prepared;
    const { hash, error } = await sendSolanaTransaction({
      connection: provider,
      walletAddress: wallet.publicKey.toBase58(),
      name: "DFlow swap",
      shouldWait: Boolean(swapInput.shouldWaitTransactionComfirmed),
      timeout,
      sign: async () => {
        transaction.sign([wallet]);
        return {
          transactionBinary: transaction.serialize(),
          lastValidBlockHeight,
        };
      },
    });
    return [hash, error, outAmount];
  };
}
