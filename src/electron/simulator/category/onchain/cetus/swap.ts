import BN from "bn.js";
import Big from "big.js";
import { fromHEX } from "@mysten/sui/utils";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import {
  adjustForSlippage,
  d,
  Percentage,
  TickMath,
} from "@cetusprotocol/cetus-sui-clmm-sdk";
import { ICetusSwapInput } from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import type { IStructuredLogPayload } from "@/electron/type";
import { SuiProvider } from "@/electron/simulator/category/onchain/sui";
import { runManySwaps } from "@/electron/simulator/category/onchain/transaction/manySwaps";
import { checkPriceImpact } from "@/electron/simulator/category/onchain/transaction/priceImpact";
import { sendSuiTransaction } from "@/electron/simulator/category/onchain/transaction/sui";
import { CetusProvider } from "./provider";

export class SwapOnCetus {
  private listNodeEndpoint: string[];
  private provider: CetusProvider;
  private suiProvider: SuiProvider;

  constructor(listNodeEndpoint: string[], suiProvider: SuiProvider) {
    this.listNodeEndpoint = listNodeEndpoint;
    this.provider = new CetusProvider();
    this.suiProvider = suiProvider;
  }

  swapLikeBuyBot = async (
    swapInput: ICetusSwapInput,
    privateKey: string,
    numberOfTransaction: number,
    timeout: number,
    logInfo: IStructuredLogPayload,
  ): Promise<[string[], Error | null]> => {
    const startTime = new Date().getTime();
    const wallet = Ed25519Keypair.fromSecretKey(fromHEX(privateKey));

    const [listHash, err] = await runManySwaps(numberOfTransaction, () =>
      this.swap(swapInput, wallet, timeout, logInfo),
    );

    const endTime = new Date().getTime();
    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Executing Cetus trade with wallet ${wallet?.toSuiAddress()}, all ${numberOfTransaction} transaction done, take: ${
        (endTime - startTime) / 1000
      } seconds`,
    });
    return [listHash, err];
  };

  swapNormal = async (
    swapInput: ICetusSwapInput,
    privateKey: string,
    timeout: number,
    logInfo: IStructuredLogPayload,
  ): Promise<[string | null, Error | null, string | null]> => {
    const wallet = Ed25519Keypair.fromSecretKey(fromHEX(privateKey));
    return this.swap(swapInput, wallet, timeout, logInfo);
  };

  swap = async (
    swapInput: ICetusSwapInput,
    wallet: Ed25519Keypair,
    timeout: number,
    logInfo: IStructuredLogPayload,
  ): Promise<[string | null, Error | null, string | null]> => {
    const {
      poolAddress,
      inputTokenAddress,
      outputTokenAddress,
      slippagePercentage,
      amount,
    } = swapInput;

    const [client, , errProvider] = this.provider.getNextClient(
      this.listNodeEndpoint,
    );
    if (!client) {
      return [
        null,
        Error("can not get provider " + errProvider?.message),
        null,
      ];
    }

    client.senderAddress = wallet.toSuiAddress(); // sdk will raise error if senderAddress is not set

    const [pool, errPool] = await this.provider.getPool(
      inputTokenAddress,
      outputTokenAddress,
      poolAddress,
      this.listNodeEndpoint,
    );
    if (errPool || !pool) {
      return [null, errPool, null];
    }

    const decimalsA = await this.suiProvider.getTokenDecimal(
      pool?.coinTypeA,
      client.fullClient,
    );
    const decimalsB = await this.suiProvider.getTokenDecimal(
      pool?.coinTypeB,
      client.fullClient,
    );
    const byAmountIn = true;
    const slippage = Percentage.fromDecimal(d(slippagePercentage));
    const a2b = inputTokenAddress === pool?.coinTypeA;
    const inputDecimals = a2b ? decimalsA : decimalsB;
    // Round amount to token decimal precision before converting to raw units
    const roundedAmount = new Big(amount).toFixed(inputDecimals, Big.roundDown);
    const amountIn = new Big(roundedAmount)
      .mul(new Big(Math.pow(10, inputDecimals)))
      .round(0, Big.roundDown)
      .toFixed();
    const res: any = await client.Swap.preswap({
      pool,
      currentSqrtPrice: pool.current_sqrt_price,
      coinTypeA: pool.coinTypeA,
      coinTypeB: pool.coinTypeB,
      decimalsA,
      decimalsB,
      a2b,
      byAmountIn,
      amount: amountIn,
    });
    const { currentSqrtPrice, estimatedEndSqrtPrice } = res;
    const beforePrice = TickMath.sqrtPriceX64ToPrice(
      currentSqrtPrice,
      decimalsA,
      decimalsB,
    ).toNumber();
    const afterPrice = TickMath.sqrtPriceX64ToPrice(
      estimatedEndSqrtPrice,
      decimalsA,
      decimalsB,
    ).toNumber();
    const priceImpact =
      (Math.abs(afterPrice - beforePrice) * 100) / beforePrice;
    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Executing Cetus trade with price impact: ${priceImpact}%, slippage: ${slippagePercentage}%`,
    });
    const priceImpactErr = checkPriceImpact(
      "Cetus",
      priceImpact,
      swapInput.priceImpactPercentage,
    );
    if (priceImpactErr) {
      return [null, priceImpactErr, null];
    }

    const toAmount = byAmountIn
      ? new BN(res.estimatedAmountOut)
      : new BN(res.estimatedAmountIn);

    const outputTokenDecimals = a2b ? decimalsB : decimalsA;
    const outputAmount = new Big(res.estimatedAmountOut || 0)
      .div(new Big(10).pow(outputTokenDecimals))
      .toString();

    const amountLimit = adjustForSlippage(toAmount, slippage, !byAmountIn);

    const { hash, error } = await sendSuiTransaction({
      client: client.fullClient,
      signer: wallet,
      name: "Cetus swap",
      shouldWait: Boolean(swapInput.shouldWaitTransactionComfirmed),
      timeout,
      buildTransaction: async () => {
        const transaction = await client.Swap.createSwapTransactionPayload({
          pool_id: pool.poolAddress,
          a2b,
          by_amount_in: byAmountIn,
          amount: amountIn,
          amount_limit: amountLimit.toString(),
          coinTypeA: pool.coinTypeA,
          coinTypeB: pool.coinTypeB,
        });
        if (swapInput.gasPrice) {
          transaction.setGasPrice(swapInput.gasPrice);
        }
        return transaction;
      },
    });
    return [hash, error, outputAmount];
  };
}
