import Big from "big.js";
import { AxiosProxyConfig } from "axios";
import { Keypair, PublicKey, VersionedTransaction } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { logEveryWhere } from "@/electron/service/util";
import type { IStructuredLogPayload } from "@/electron/type";
import { SolanaProvider } from "@/electron/simulator/category/onchain/solana";
import { IJupiterSwapInput } from "@/electron/type";
import { getKeypairFromPrivateKey } from "@/electron/simulator/category/onchain/util";
import { runManySwaps } from "@/electron/simulator/category/onchain/transaction/manySwaps";
import { checkPriceImpact } from "@/electron/simulator/category/onchain/transaction/priceImpact";
import { sendSolanaTransaction } from "@/electron/simulator/category/onchain/transaction/solana";
import {
  PLATFORM_SOL_WALLET,
  PLATFORM_SWAP_FEE_BPS,
  SOL_MINT_ADDRESS,
  USDC_MINT_ADDRESS_ON_SOLANA,
  USDT_MINT_ADDRESS_ON_SOLANA,
} from "@/electron/constant";
import { JupiterClient } from "./client";
import { buildJupiterTransaction } from "./transaction";

const TOTAL_BPS = 10_000;

// example: 0.3% of "1000000" => "3000"
export const getPlatformFee = (amount: string): string =>
  new Big(amount)
    .mul(PLATFORM_SWAP_FEE_BPS)
    .div(TOTAL_BPS)
    .round(0, Big.roundDown)
    .toFixed();

// The fee is SOL when the swap has SOL, else USDC or USDT when the swap has one of them
export const getFeeAccount = (swapInput: IJupiterSwapInput): string | null => {
  const swapPair = [swapInput.inputTokenAddress, swapInput.outputTokenAddress];
  if (swapPair.includes(SOL_MINT_ADDRESS)) {
    return null;
  }
  const feeTokenAddress = [
    USDC_MINT_ADDRESS_ON_SOLANA,
    USDT_MINT_ADDRESS_ON_SOLANA,
  ].find((tokenAddress) => swapPair.includes(tokenAddress));
  if (!feeTokenAddress) {
    return null;
  }
  return getAssociatedTokenAddressSync(
    new PublicKey(feeTokenAddress),
    new PublicKey(PLATFORM_SOL_WALLET),
  ).toBase58();
};

export class SwapOnJupiter {
  private listNodeEndpoint: string[];
  private listJupiterApiKey: string[];
  private provider: SolanaProvider;
  private jupiterClient: JupiterClient;
  private currentJupiterApiKeyIndex: number;

  constructor(
    listNodeEndpoint: string[],
    listJupiterApiKey: string[],
    solanaProvider: SolanaProvider,
  ) {
    this.listNodeEndpoint = listNodeEndpoint;
    this.listJupiterApiKey = listJupiterApiKey;
    this.provider = solanaProvider;
    this.jupiterClient = new JupiterClient();
    this.currentJupiterApiKeyIndex = 0;
  }

  private getJupiterApiKey = (): string => {
    this.currentJupiterApiKeyIndex =
      (this.currentJupiterApiKeyIndex + 1) % this.listJupiterApiKey.length;
    return this.listJupiterApiKey[this.currentJupiterApiKeyIndex];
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
      message: `Executing Jupite trade with Wallet ${wallet?.publicKey.toBase58()}, all ${numberOfTransaction} transaction done, take: ${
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

    const apiKey = this.getJupiterApiKey();
    if (!apiKey) {
      return [
        null,
        Error(
          "Jupiter API key is not found, please set it in the Settings page",
        ),
        null,
      ];
    }

    const isFromSol = swapInput.inputTokenAddress === SOL_MINT_ADDRESS;
    const isToSol = swapInput.outputTokenAddress === SOL_MINT_ADDRESS;
    const totalAmount = swapInput.amount;
    let feeLamports = "0";
    if (isFromSol) {
      // the fee is a part of the amount, so the user never spends more than it
      feeLamports = getPlatformFee(totalAmount);
      swapInput = {
        ...swapInput,
        amount: new Big(totalAmount).minus(feeLamports).toFixed(),
      };
    }

    const feeAccount = getFeeAccount(swapInput);
    const shouldGetSolValue = !isFromSol && !isToSol && !feeAccount;
    const [[build, errBuild], [solValue]] = await Promise.all([
      this.jupiterClient.getBuild(
        swapInput,
        wallet.publicKey.toBase58(),
        apiKey,
        feeAccount,
        proxy,
      ),
      shouldGetSolValue
        ? this.jupiterClient.getSolValue(
            swapInput.inputTokenAddress,
            totalAmount,
            apiKey,
            proxy,
          )
        : [null],
    ]);
    if (errBuild || !build) {
      return [
        null,
        Error("Swap on Jupiter error, can not get quote " + errBuild?.message),
        null,
      ];
    }

    let outAmount = build.outAmount;
    if (isToSol) {
      feeLamports = getPlatformFee(outAmount);
      outAmount = new Big(outAmount).minus(feeLamports).toFixed();
    } else if (solValue) {
      feeLamports = getPlatformFee(solValue);
    }

    const priceImpactPercentage = build.priceImpactPct
      ? Math.abs(Number(build.priceImpactPct) * 100)
      : NaN;
    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Executing Jupiter trade for wallet ${wallet.publicKey.toBase58()} with price impact: ${priceImpactPercentage}%, slippage: ${
        build.slippageBps / 100
      }%`,
    });
    const priceImpactErr = checkPriceImpact(
      "Jupiter",
      priceImpactPercentage,
      swapInput.maxPriceImpactPercentage,
    );
    if (priceImpactErr) {
      return [null, priceImpactErr, null];
    }

    let transaction: VersionedTransaction;
    try {
      transaction = await buildJupiterTransaction({
        connection: provider,
        build,
        wallet: wallet.publicKey,
        feeLamports,
        maxPriorityFee: Number(swapInput.pritorityFeeMicroLamport || 0),
      });
    } catch (err: any) {
      return [null, err, null];
    }

    const { hash, error } = await sendSolanaTransaction({
      connection: provider,
      walletAddress: wallet.publicKey.toBase58(),
      name: "Jupiter swap",
      shouldWait: Boolean(swapInput.shouldWaitTransactionComfirmed),
      timeout,
      sign: async () => {
        transaction.sign([wallet]);
        return {
          transactionBinary: transaction.serialize(),
          lastValidBlockHeight:
            build.blockhashWithMetadata.lastValidBlockHeight,
        };
      },
    });
    return [hash, error, outAmount];
  };
}
