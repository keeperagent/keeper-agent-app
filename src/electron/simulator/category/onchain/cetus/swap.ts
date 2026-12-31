import BN from "bn.js";
import Big from "big.js";
import { BigNumber } from "ethers";
import type { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { adjustForSlippage, d, Percentage } from "@cetusprotocol/common-sdk";
import { ICetusSwapInput } from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import type { IStructuredLogPayload } from "@/electron/type";
import {
  getSuiKeypair,
  isSameCoin,
  SuiProvider,
} from "@/electron/simulator/category/onchain/sui";
import { runManySwaps } from "@/electron/simulator/category/onchain/transaction/manySwaps";
import {
  checkPriceImpact,
  getPriceImpact,
} from "@/electron/simulator/category/onchain/transaction/priceImpact";
import type { IGetAmountOut } from "@/electron/simulator/category/onchain/transaction/evmQuote";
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
    const wallet = getSuiKeypair(privateKey);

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
    const wallet = getSuiKeypair(privateKey);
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

    client.setSenderAddress(wallet.toSuiAddress());

    const [pool, errPool] = await this.provider.getPool(
      client,
      inputTokenAddress,
      outputTokenAddress,
      poolAddress,
    );
    if (errPool || !pool) {
      return [null, errPool, null];
    }

    const coinTypes = {
      coin_type_a: pool.coin_type_a,
      coin_type_b: pool.coin_type_b,
    };
    const decimalsA = await this.suiProvider.getTokenDecimal(
      pool.coin_type_a,
      client.FullClient,
    );
    const decimalsB = await this.suiProvider.getTokenDecimal(
      pool.coin_type_b,
      client.FullClient,
    );
    const slippage = Percentage.fromDecimal(d(slippagePercentage));
    const a2b = isSameCoin(inputTokenAddress, pool.coin_type_a);
    const inputDecimals = a2b ? decimalsA : decimalsB;
    // Round amount to token decimal precision before converting to raw units
    const roundedAmount = new Big(amount).toFixed(inputDecimals, Big.roundDown);
    const amountIn = new Big(roundedAmount)
      .mul(new Big(Math.pow(10, inputDecimals)))
      .round(0, Big.roundDown)
      .toFixed();
    const getAmountOut: IGetAmountOut = async (rawAmount) => {
      const quote = await client.Swap.preSwap({
        pool,
        current_sqrt_price: pool.current_sqrt_price,
        ...coinTypes,
        decimals_a: decimalsA,
        decimals_b: decimalsB,
        a2b,
        by_amount_in: true,
        amount: rawAmount.toString(),
      });
      // is_exceed: the pool has not enough coins for the full amount
      return quote.is_exceed
        ? null
        : BigNumber.from(quote.estimated_amount_out);
    };
    const rawAmountIn = BigNumber.from(amountIn);
    const amountOut = await getAmountOut(rawAmountIn);
    if (!amountOut || amountOut.isZero()) {
      return [null, Error("the pool can not swap this amount"), null];
    }

    const priceImpact = swapInput.priceImpactPercentage
      ? await getPriceImpact(rawAmountIn, amountOut, getAmountOut)
      : null; // no limit, no need for one more request
    const priceImpactText =
      priceImpact === null ? "not checked" : `${priceImpact.toFixed(2)}%`;
    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Executing Cetus trade with price impact: ${priceImpactText}, slippage: ${slippagePercentage}%`,
    });
    const priceImpactErr = checkPriceImpact(
      "Cetus",
      priceImpact,
      swapInput.priceImpactPercentage,
    );
    if (priceImpactErr) {
      return [null, priceImpactErr, null];
    }

    const outputTokenDecimals = a2b ? decimalsB : decimalsA;
    const outputAmount = new Big(amountOut.toString())
      .div(new Big(10).pow(outputTokenDecimals))
      .toString();

    const amountLimit = adjustForSlippage(
      new BN(amountOut.toString()),
      slippage,
      false,
    );

    const { hash, error } = await sendSuiTransaction({
      client: client.FullClient,
      signer: wallet,
      name: "Cetus swap",
      shouldWait: Boolean(swapInput.shouldWaitTransactionComfirmed),
      timeout,
      buildTransaction: async () => {
        const transaction = await client.Swap.createSwapPayload({
          pool_id: pool.id,
          a2b,
          by_amount_in: true,
          amount: amountIn,
          amount_limit: amountLimit.toString(),
          ...coinTypes,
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
