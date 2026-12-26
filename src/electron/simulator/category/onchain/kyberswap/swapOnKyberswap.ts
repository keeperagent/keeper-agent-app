import { Wallet, ethers } from "ethers";
import { AxiosProxyConfig } from "axios";
import { EVMProvider } from "@/electron/simulator/category/onchain/evm";
import {
  MAP_KYBER_ROUTER_ADDRESS_BY_CHAIN,
  PLATFORM_EVM_WALLET,
  PLATFORM_SWAP_FEE_BPS,
} from "@/electron/constant";
import { ERC20_ABI } from "@/electron/simulator/category/onchain/abi/erc20";
import { ISwapKyberswapInput } from "@/electron/type";
import {
  approveEvmToken,
  sendEvmTransaction,
} from "@/electron/simulator/category/onchain/transaction/evm";
import {
  estimateEvmGas,
  getEvmGasFee,
  zero,
} from "@/electron/simulator/category/onchain/transaction/evmGas";
import {
  checkSwapAmount,
  toTokenUnits,
} from "@/electron/simulator/category/onchain/transaction/evmSwap";
import { runManySwaps } from "@/electron/simulator/category/onchain/transaction/manySwaps";
import { checkPriceImpact } from "@/electron/simulator/category/onchain/transaction/priceImpact";
import { logEveryWhere } from "@/electron/service/util";
import type { IStructuredLogPayload } from "@/electron/type";
import { KyberSwapClient, ISwapTxData } from "./client";

const NATIVE_TOKEN_DECIMAL = 18;

export class SwapOnKyberswap {
  private listNodeEndpoint: string[];
  private evmProvider: EVMProvider;
  private kyberswapClient: KyberSwapClient;

  constructor(_listNodeEndpoint: string[]) {
    this.listNodeEndpoint = _listNodeEndpoint;
    this.evmProvider = new EVMProvider();
    this.kyberswapClient = new KyberSwapClient(
      PLATFORM_SWAP_FEE_BPS,
      PLATFORM_EVM_WALLET,
    );
  }

  async swapLikeBuyBot(
    input: ISwapKyberswapInput,
    privateKey: string,
    numberOfTransaction: number,
    timeout: number,
    logInfo: IStructuredLogPayload,
    proxy?: AxiosProxyConfig,
  ): Promise<[string[], Error | null]> {
    const startTime = new Date().getTime();

    const [provider, , errProvider] = this.evmProvider.getNextProvider(
      this.listNodeEndpoint,
    );
    if (!provider) {
      return [[], Error("can not get provider " + errProvider?.message)];
    }
    const wallet = new ethers.Wallet(privateKey, provider);

    await this.fillTokenDecimal(input, provider);
    await this.checkApproval(
      input,
      wallet,
      provider,
      timeout,
      numberOfTransaction,
    );

    const [listHash, err] = await runManySwaps(numberOfTransaction, () =>
      this.swap({ ...input }, wallet, timeout, logInfo, proxy),
    );
    const endTime = new Date().getTime();
    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Executing Kyberswap trade with wallet ${
        wallet?.address
      }, all ${numberOfTransaction} transaction done, take: ${
        (endTime - startTime) / 1000
      } seconds`,
    });
    return [listHash, err];
  }

  async swapNormal(
    input: ISwapKyberswapInput,
    privateKey: string,
    timeout: number,
    logInfo: IStructuredLogPayload,
    proxy?: AxiosProxyConfig,
  ): Promise<[string | null, Error | null, ISwapTxData | null]> {
    const [provider, , errProvider] = this.evmProvider.getNextProvider(
      this.listNodeEndpoint,
    );
    if (!provider || errProvider) {
      return [
        null,
        Error("can not get provider " + errProvider?.message),
        null,
      ];
    }

    const wallet = new ethers.Wallet(privateKey, provider);
    await this.fillTokenDecimal(input, provider);
    await this.checkApproval(input, wallet, provider, timeout, 1);
    return this.swap(input, wallet, timeout, logInfo, proxy);
  }

  private async swap(
    input: ISwapKyberswapInput,
    wallet: ethers.Wallet,
    timeout: number,
    logInfo: IStructuredLogPayload,
    proxy?: AxiosProxyConfig,
  ): Promise<[string | null, Error | null, ISwapTxData | null]> {
    try {
      const validatedErr = await checkSwapAmount(
        this.evmProvider,
        this.listNodeEndpoint,
        input,
        wallet?.address,
      );
      if (validatedErr) {
        return [null, validatedErr, null];
      }

      return await this.executeSwap(input, wallet, timeout, logInfo, proxy);
    } catch (err: any) {
      return [null, err, null];
    }
  }

  private async fillTokenDecimal(
    input: ISwapKyberswapInput,
    provider: ethers.providers.JsonRpcProvider,
  ): Promise<void> {
    input.inputTokenDecimal = input.isInputNativeToken
      ? NATIVE_TOKEN_DECIMAL
      : await this.evmProvider.getTokenDecimal(
          [provider.connection.url],
          input.inputTokenAddress,
        );
    input.outputTokenDecimal = input.isOutputNativeToken
      ? NATIVE_TOKEN_DECIMAL
      : await this.evmProvider.getTokenDecimal(
          [provider.connection.url],
          input.outputTokenAddress,
        );
  }

  private async checkApproval(
    input: ISwapKyberswapInput,
    wallet: ethers.Wallet,
    provider: ethers.providers.JsonRpcProvider,
    timeout: number,
    numberOfTransaction: number,
  ): Promise<[string | null, Error | null]> {
    // do not need approval if input is native token
    if (input.isInputNativeToken) {
      return [null, null];
    }

    const inputTokenContract = new ethers.Contract(
      input.inputTokenAddress,
      ERC20_ABI,
      wallet,
    );
    const approvalAmount = await inputTokenContract?.allowance(
      wallet?.address,
      MAP_KYBER_ROUTER_ADDRESS_BY_CHAIN[input.chainKey],
    );

    const amountIn = toTokenUnits(input.amount, input.inputTokenDecimal).mul(
      numberOfTransaction,
    );
    if (amountIn.lte(approvalAmount)) {
      return [null, null];
    }

    let gasPrice = input?.gasPrice || ethers.BigNumber.from(0);
    if (!input.isUseCustomGasPrice) {
      const suggestedGasFee = await provider?.getFeeData();
      gasPrice = suggestedGasFee.gasPrice || ethers.BigNumber.from(0);
    }

    const approvalTxHash = await approveEvmToken({
      wallet,
      tokenAddress: input.inputTokenAddress,
      spenderAddress: MAP_KYBER_ROUTER_ADDRESS_BY_CHAIN[input.chainKey],
      gasPrice,
      name: "Kyberswap approval",
      timeout,
    });

    return [approvalTxHash, null];
  }

  private resolvePriceImpact = async (
    input: ISwapKyberswapInput,
    routeSummary: any,
    priceImpactFromUsd: number | null,
    proxy?: AxiosProxyConfig,
  ): Promise<[number | null, Error | null]> => {
    if (priceImpactFromUsd !== null) {
      return [priceImpactFromUsd, null];
    }
    const [spotPriceImpact, spotErr] =
      await this.kyberswapClient.getPriceImpactFromSpotRate(
        input,
        routeSummary,
        proxy,
      );
    if ((spotErr || spotPriceImpact === null) && input.priceImpact) {
      return [null, spotErr || Error("can not calculate price impact")];
    }
    return [spotPriceImpact, null];
  };

  // return [txHash, error, swapTxData]
  private async executeSwap(
    input: ISwapKyberswapInput,
    wallet: Wallet,
    timeout: number,
    logInfo: IStructuredLogPayload,
    proxy?: AxiosProxyConfig,
  ): Promise<[string | null, Error | null, ISwapTxData | null]> {
    const [routeSummary, priceImpactFromUsd, err] =
      await this.kyberswapClient.getSwapRoute(input, proxy);
    if (err) {
      return [null, err, null];
    }
    if (!routeSummary) {
      return [null, Error("can not get swap route"), null];
    }

    const [priceImpact, priceImpactErr] = await this.resolvePriceImpact(
      input,
      routeSummary,
      priceImpactFromUsd,
      proxy,
    );
    if (priceImpactErr) {
      return [null, priceImpactErr, null];
    }

    const priceImpactDisplay =
      priceImpact !== null ? `${priceImpact.toFixed(2)}%` : "unknown";
    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Executing Kyberswap trade with token input ${input.inputTokenAddress}, token output ${input.outputTokenAddress}, price impact: ${priceImpactDisplay}, slippage: ${input.slippage}%`,
    });

    const maxPriceImpactErr = checkPriceImpact(
      "Kyberswap",
      priceImpact,
      input.priceImpact,
    );
    if (maxPriceImpactErr) {
      return [null, maxPriceImpactErr, null];
    }

    const [swapTxData, errSwapTxData] =
      await this.kyberswapClient.getSwapTxData(
        input,
        routeSummary,
        wallet,
        proxy,
      );
    if (errSwapTxData) {
      return [null, errSwapTxData, null];
    }
    if (!swapTxData) {
      return [null, Error("can not get swap tx data"), null];
    }
    if (
      swapTxData?.routerAddress?.toLowerCase() !==
      MAP_KYBER_ROUTER_ADDRESS_BY_CHAIN[input.chainKey]
    ) {
      return [
        null,
        Error(
          `router address is not correct, get ${
            swapTxData?.routerAddress
          }, expect ${MAP_KYBER_ROUTER_ADDRESS_BY_CHAIN[input.chainKey]}`,
        ),
        null,
      ];
    }

    const amountIn = toTokenUnits(input.amount, input.inputTokenDecimal);
    // the same endpoint from the quote to the result
    const provider = wallet.provider as ethers.providers.JsonRpcProvider;

    let gasLimit = input.gasLimit;
    const transactionValue = input.isInputNativeToken ? amountIn : zero;

    const [estimatedGasLimit, errGasLimit] = await estimateEvmGas(provider, {
      to: swapTxData?.routerAddress,
      data: swapTxData?.data,
      from: wallet?.address,
      value: transactionValue.toString(),
    });
    if (errGasLimit) {
      return [null, errGasLimit, null];
    }
    if (
      (!input.isUseCustomGasLimit || gasLimit.toString() === "0") &&
      estimatedGasLimit !== null
    ) {
      // Multiply by 1.5 (add 50% buffer) - use mul(3).div(2) since BigNumber doesn't accept decimals
      gasLimit = estimatedGasLimit.mul(3).div(2);
    }

    const gasFee = await getEvmGasFee(provider, input);
    const txRequest: ethers.providers.TransactionRequest = {
      data: swapTxData?.data,
      to: swapTxData?.routerAddress,
      value: transactionValue,
      from: wallet?.address,
      ...gasFee,
      gasLimit: gasLimit || undefined,
    };

    const { hash, error } = await sendEvmTransaction({
      wallet,
      request: txRequest,
      name: "Kyberswap swap",
      shouldWait: input.shouldWaitTransactionComfirmed,
      timeout,
    });
    return [hash, error, swapTxData];
  }
}
