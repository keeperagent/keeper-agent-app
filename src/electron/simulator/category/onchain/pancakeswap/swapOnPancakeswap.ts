import { ChainId } from "@pancakeswap/chains";
import { BigNumber, Wallet, ethers } from "ethers";
import {
  CurrencyAmount,
  ERC20Token,
  Native,
  Pair,
  Percent,
  TradeType,
  Route as V2Route,
  Trade as V2Trade,
} from "@pancakeswap/sdk";
import { Pool, Trade as V3Trade, Route as V3Route } from "@pancakeswap/v3-sdk";
import {
  PoolType,
  RouteType,
  SmartRouterTrade,
  V2Pool,
  V3Pool,
  SmartRouter,
} from "@pancakeswap/smart-router";
import { getBinPoolTokenPrice } from "@pancakeswap/infinity-sdk";
import {
  PermitSingle,
  AllowanceTransfer,
  getPermit2Address,
} from "@pancakeswap/permit2-sdk";
import { AllowanceProvider } from "@uniswap/permit2-sdk";
import {
  PancakeSwapOptions,
  Permit2Signature,
  getUniversalRouterAddress,
  PancakeSwapUniversalRouter,
} from "@pancakeswap/universal-router-sdk";
import { PoolProvider } from "./poolProvider";
import type { InfinityClPoolData } from "./poolProvider";
import type { InfinityBinPool as SmartRouterInfinityBinPool } from "@pancakeswap/smart-router";
import { EVMProvider } from "@/electron/simulator/category/onchain/evm";
import { POOL_TYPE } from "@/electron/constant";
import { ERC20_ABI } from "@/electron/simulator/category/onchain/abi/erc20";
import { ISwapEVMInput } from "@/electron/type";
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
import {
  MAX_PERMIT_AMOUNT,
  PERMIT_LIFETIME_SECOND,
} from "@/electron/simulator/category/onchain/uniswap/swapOnUniswap";
import { logEveryWhere } from "@/electron/service/util";
import type { IStructuredLogPayload } from "@/electron/type";

type AddressType = `0x${string}`;

export class SwapOnPancakeswap {
  private chainId: ChainId;
  private listNodeEndpoint: string[];
  private evmProvider: EVMProvider;
  private poolProvider: PoolProvider;

  constructor(_chainId: ChainId, _listNodeEndpoint: string[]) {
    this.chainId = _chainId;
    this.listNodeEndpoint = _listNodeEndpoint;
    this.evmProvider = new EVMProvider();
    this.poolProvider = new PoolProvider(this.chainId);
  }

  async swapLikeBuyBot(
    input: ISwapEVMInput,
    privateKey: string,
    numberOfTransaction: number,
    timeout: number,
    logInfo: IStructuredLogPayload,
  ): Promise<[string[], Error | null]> {
    const startTime = new Date().getTime();

    const [provider, , errProvider] = this.evmProvider.getNextProvider(
      this.listNodeEndpoint,
    );
    if (!provider) {
      return [[], Error("can not get provider " + errProvider?.message)];
    }
    const wallet = new ethers.Wallet(privateKey, provider);
    await this.checkApprovalForPermit2Contract(
      input,
      wallet,
      provider,
      timeout,
    );

    // the first swap also saves the permission for all of them, so the others wait for it
    const isFirstAlone = !input.isInputNativeToken;
    const [listHash, err] = await runManySwaps(
      numberOfTransaction,
      (index) => {
        const isWaiting = isFirstAlone && index === 0;
        return this.swap(
          {
            ...input,
            shouldWaitTransactionComfirmed:
              isWaiting || input.shouldWaitTransactionComfirmed,
          },
          wallet,
          provider,
          timeout,
          isWaiting ? numberOfTransaction : 1,
          logInfo,
        );
      },
      isFirstAlone,
    );
    const endTime = new Date().getTime();
    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Executing Pancakeswap trade with wallet ${
        wallet?.address
      }, all ${numberOfTransaction} transaction done, take: ${
        (endTime - startTime) / 1000
      } seconds`,
    });
    return [listHash, err];
  }

  async swapNormal(
    input: ISwapEVMInput,
    privateKey: string,
    timeout: number,
    logInfo: IStructuredLogPayload,
  ): Promise<[string | null, Error | null, string | null]> {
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
    await this.checkApprovalForPermit2Contract(
      input,
      wallet,
      provider,
      timeout,
    );
    return this.swap(input, wallet, provider, timeout, 1, logInfo);
  }

  private async swap(
    input: ISwapEVMInput,
    wallet: ethers.Wallet,
    provider: ethers.providers.JsonRpcProvider,
    timeout: number,
    numberOfSwap: number, // how many swaps the permission is for
    logInfo: IStructuredLogPayload,
  ): Promise<[string | null, Error | null, string | null]> {
    try {
      const [poolType, poolTypeErr] = await this.poolProvider.getPoolType(
        input.poolAddress,
        provider,
      );
      if (poolTypeErr) {
        return [null, poolTypeErr, null];
      }
      if (!poolType) {
        return [null, Error("can not get pool type"), null];
      }

      input = {
        ...input,
        poolType: poolType! as POOL_TYPE,
      };

      const validatedErr = await checkSwapAmount(
        this.evmProvider,
        this.listNodeEndpoint,
        input,
        wallet?.address,
      );
      if (validatedErr) {
        return [null, validatedErr, null];
      }

      input.inputTokenDecimal = input.isInputNativeToken
        ? Native.onChain(this.chainId).decimals
        : await this.evmProvider.getTokenDecimal(
            [provider.connection.url],
            input.inputTokenAddress,
          );

      input.outputTokenDecimal = input.isOutputNativeToken
        ? Native.onChain(this.chainId).decimals
        : await this.evmProvider.getTokenDecimal(
            [provider.connection.url],
            input.outputTokenAddress,
          );

      const [inputTokenPermit, err] = await this.prepareSwap(
        input,
        wallet,
        provider,
        numberOfSwap,
      );
      if (err) {
        return [null, err, null];
      }

      return await this.executeSwap(
        input,
        wallet,
        inputTokenPermit,
        timeout,
        logInfo,
      );
    } catch (err: any) {
      return [null, err, null];
    }
  }

  // return [inputTokenPermit, error]
  private async prepareSwap(
    input: ISwapEVMInput,
    wallet: Wallet,
    provider: ethers.providers.JsonRpcProvider,
    numberOfSwap: number, // how many swaps the permission is for
  ): Promise<[Permit2Signature | undefined, Error | null]> {
    if (input.isInputNativeToken) {
      return [undefined, null];
    }
    const permit2Address = getPermit2Address(this.chainId as any);
    if (!permit2Address) {
      return [undefined, Error("can not get permit2 address")];
    }

    // get permit signature for swap
    const allowanceProvider = new AllowanceProvider(provider, permit2Address);
    let inputTokenPermit: Permit2Signature | undefined = undefined;
    const {
      amount: permitAmount,
      expiration,
      nonce,
    } = await allowanceProvider.getAllowanceData(
      input.inputTokenAddress,
      wallet?.address,
      getUniversalRouterAddress(this.chainId as any),
    );

    const amountIn = toTokenUnits(input.amount, input.inputTokenDecimal);
    let approvalAmount = amountIn.mul(numberOfSwap);
    // a permission left from an earlier run must be enough for all swaps, not only for the first
    if (
      permitAmount.lt(approvalAmount) ||
      new Date().getTime() / 1000 > expiration
    ) {
      if (approvalAmount.gt(MAX_PERMIT_AMOUNT)) {
        approvalAmount = MAX_PERMIT_AMOUNT;
      }

      const permitSingle: PermitSingle = {
        details: {
          token: input.inputTokenAddress,
          amount: approvalAmount.toString(),
          expiration: this.toDeadline(PERMIT_LIFETIME_SECOND),
          nonce,
        },
        spender: getUniversalRouterAddress(this.chainId as any),
        sigDeadline: this.toDeadline(input.dealineInSecond),
      };

      const { domain, types, values } = AllowanceTransfer.getPermitData(
        permitSingle,
        getPermit2Address(this.chainId as any),
        this.chainId,
      );
      const permitSignature = await wallet._signTypedData(
        domain,
        types,
        values,
      );
      inputTokenPermit = {
        ...permitSingle,
        signature: permitSignature as AddressType,
      };
    }

    return [inputTokenPermit, null];
  }

  private async checkApprovalForPermit2Contract(
    input: ISwapEVMInput,
    wallet: ethers.Wallet,
    provider: ethers.providers.JsonRpcProvider,
    timeout: number,
  ): Promise<[string | null, Error | null]> {
    // do not need approval if input is native token
    if (input.isInputNativeToken) {
      return [null, null];
    }

    const permit2Address = getPermit2Address(this.chainId as any);
    if (!permit2Address) {
      return [null, Error("can not get permit2 address")];
    }

    const inputTokenContract = new ethers.Contract(
      input.inputTokenAddress,
      ERC20_ABI,
      wallet,
    );
    const approvalAmount = await inputTokenContract?.allowance(
      wallet?.address,
      permit2Address,
    );
    let approvalTxHash: string | null = null;
    let gasPrice = input?.gasPrice || ethers.BigNumber.from(0);
    if (!input.isUseCustomGasPrice) {
      const suggestedGasFee = await provider?.getFeeData();
      gasPrice = suggestedGasFee.gasPrice || ethers.BigNumber.from(0);
    }

    if (
      !ethers.constants.MaxUint256.eq(
        ethers.BigNumber.from(approvalAmount?.toString()),
      )
    ) {
      // approve unlimit amount for Permit2 contract
      approvalTxHash = await approveEvmToken({
        wallet,
        tokenAddress: input.inputTokenAddress,
        spenderAddress: permit2Address,
        gasPrice,
        name: "Pancakeswap approval",
        timeout,
      });
    }

    return [approvalTxHash, null];
  }

  private getSwapToken(input: ISwapEVMInput): [ERC20Token, ERC20Token] {
    const inputToken = new ERC20Token(
      this.chainId,
      input.inputTokenAddress as AddressType,
      input.inputTokenDecimal,
      "",
    );

    const outputToken = new ERC20Token(
      this.chainId,
      input.outputTokenAddress as AddressType,
      input.outputTokenDecimal,
      "",
    );

    return [inputToken, outputToken];
  }

  // return [txHash, error]
  private async executeSwap(
    input: ISwapEVMInput,
    wallet: Wallet,
    inputTokenPermit: Permit2Signature | undefined,
    timeout: number,
    logInfo: IStructuredLogPayload,
  ): Promise<[string | null, Error | null, string | null]> {
    const [inputToken, outputToken] = this.getSwapToken(input);
    const amountIn = toTokenUnits(input.amount, input.inputTokenDecimal);

    const nativeToken = Native.onChain(this.chainId);
    const tokenUsedAsInput = input.isInputNativeToken
      ? nativeToken
      : inputToken;
    const tokenUsedAsOutput = input.isOutputNativeToken
      ? nativeToken
      : outputToken;

    const options: PancakeSwapOptions = {
      slippageTolerance: this.createPercentFromString(
        input.slippage?.toString(),
      ),
      deadlineOrPreviousBlockhash: this.toDeadline(input.dealineInSecond),
      recipient: wallet?.address as AddressType,
      inputTokenPermit,
    };

    // the same endpoint from the quote to the result
    const provider = wallet.provider as ethers.providers.JsonRpcProvider;

    let tradeCommand: SmartRouterTrade<TradeType> | null = null;
    if (input.poolType === POOL_TYPE.PANCAKESWAP_V3_POOL) {
      const [pool, v3PoolErr] = await this.poolProvider.getPancakeV3Pool(
        inputToken,
        outputToken,
        input.poolAddress,
        provider,
      );
      if (v3PoolErr || !pool) {
        return [null, v3PoolErr, null];
      }

      tradeCommand = await this.getPancakeV3TradeCommand(
        tokenUsedAsInput,
        tokenUsedAsOutput,
        pool,
        amountIn,
      );
    } else if (input.poolType === POOL_TYPE.PANCAKESWAP_V2_POOL) {
      const [pool, v2PoolErr] = await this.poolProvider.getPancakeV2Pool(
        inputToken,
        outputToken,
        input.poolAddress,
        provider,
      );
      if (v2PoolErr || !pool) {
        return [null, v2PoolErr, null];
      }

      tradeCommand = this.getPancakeV2TradeCommand(
        tokenUsedAsInput,
        tokenUsedAsOutput,
        pool,
        amountIn,
      );
    } else if (input.poolType === POOL_TYPE.PANCAKESWAP_INFINITY_CL_POOL) {
      const [clPool, clPoolErr] = await this.poolProvider.getInfinityClPool(
        input.poolAddress,
        inputToken,
        outputToken,
        provider,
      );
      if (clPoolErr || !clPool) {
        return [null, clPoolErr, null];
      }
      tradeCommand = await this.getInfinityClTradeCommand(
        tokenUsedAsInput,
        tokenUsedAsOutput,
        clPool,
        amountIn,
      );
    } else if (input.poolType === POOL_TYPE.PANCAKESWAP_INFINITY_BIN_POOL) {
      const [binPool, binPoolErr] = await this.poolProvider.getInfinityBinPool(
        input.poolAddress,
        inputToken,
        outputToken,
        provider,
      );
      if (binPoolErr || !binPool) {
        return [null, binPoolErr, null];
      }
      tradeCommand = this.getInfinityBinTradeCommand(
        tokenUsedAsInput,
        tokenUsedAsOutput,
        binPool,
        amountIn,
      );
    }
    if (tradeCommand === null) {
      return [null, Error("can not build trade"), null];
    }

    const priceImpact = Math.abs(
      Number(SmartRouter.getPriceImpact(tradeCommand)?.toSignificant(2)),
    );
    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Execute Pancakeswap trade with price impact: ${priceImpact}%, slippage: ${input.slippage}%`,
    });
    const priceImpactErr = checkPriceImpact(
      "Pancakeswap",
      priceImpact,
      input.priceImpact,
    );
    if (priceImpactErr) {
      return [null, priceImpactErr, null];
    }

    const params = PancakeSwapUniversalRouter.swapERC20CallParameters(
      tradeCommand,
      options,
    );

    const toAddress = getUniversalRouterAddress(this.chainId as any);
    let gasLimit = input.gasLimit;
    const transactionValue = input.isInputNativeToken ? amountIn : zero;
    const [estimatedGasLimit, errGasLimit] = await estimateEvmGas(provider, {
      to: toAddress,
      data: params?.calldata,
      from: wallet?.address,
      value: transactionValue.toString(),
    });
    if (errGasLimit) {
      return [null, errGasLimit, null];
    }
    if (!input.isUseCustomGasLimit && estimatedGasLimit !== null) {
      gasLimit = estimatedGasLimit;
    }

    const gasFee = await getEvmGasFee(provider, input);
    const txRequest: ethers.providers.TransactionRequest = {
      data: params.calldata,
      to: toAddress,
      value: transactionValue,
      from: wallet?.address,
      ...gasFee,
      gasLimit,
    };

    const outputAmount = tradeCommand.outputAmount.toExact();

    const { hash, error } = await sendEvmTransaction({
      wallet,
      request: txRequest,
      name: "Pancakeswap swap",
      shouldWait: input.shouldWaitTransactionComfirmed,
      timeout,
    });
    return [hash, error, outputAmount];
  }

  private getPancakeV2TradeCommand(
    inputToken: ERC20Token | Native,
    outputToken: ERC20Token | Native,
    pair: Pair,
    amountIn: ethers.BigNumber,
  ): SmartRouterTrade<TradeType> {
    const swapRoute = new V2Route([pair], inputToken, outputToken);
    const trade = new V2Trade(
      swapRoute,
      CurrencyAmount.fromRawAmount(inputToken, amountIn.toString()),
      TradeType.EXACT_INPUT,
    );

    const v2Pool: V2Pool = {
      type: PoolType.V2,
      reserve0: pair.reserve0,
      reserve1: pair.reserve1,
    };

    const routerTrade: SmartRouterTrade<TradeType> = {
      tradeType: trade.tradeType,
      inputAmount: trade.inputAmount,
      outputAmount: trade.outputAmount,
      routes: [
        {
          type: RouteType.V2,
          path: trade.route.path,
          inputAmount: trade.inputAmount,
          outputAmount: trade.outputAmount,
          percent: 100,
          pools: [v2Pool],
        },
      ],
      gasEstimate: BigInt(0),
      gasEstimateInUSD: CurrencyAmount.fromRawAmount(trade.route.input, 0),
    };
    return routerTrade;
  }

  private async getPancakeV3TradeCommand(
    inputToken: ERC20Token | Native,
    outputToken: ERC20Token | Native,
    pool: Pool,
    amountIn: ethers.BigNumber,
  ): Promise<SmartRouterTrade<TradeType>> {
    const swapRoute = new V3Route([pool], inputToken, outputToken);
    const trade = await V3Trade.fromRoute(
      swapRoute,
      CurrencyAmount.fromRawAmount(inputToken, amountIn.toString()),
      TradeType.EXACT_INPUT,
    );

    const v3Pool: V3Pool = {
      type: PoolType.V3,
      token0: pool.token0,
      token1: pool.token1,
      fee: pool.fee,
      sqrtRatioX96: pool.sqrtRatioX96,
      liquidity: pool.liquidity,
      tick: pool.tickCurrent,
      address: Pool.getAddress(pool.token0, pool.token1, pool.fee),
      token0ProtocolFee: new Percent(0, 100),
      token1ProtocolFee: new Percent(0, 100),
    };

    const routerTrade: SmartRouterTrade<TradeType> = {
      tradeType: trade.tradeType,
      inputAmount: trade.inputAmount,
      outputAmount: trade.outputAmount,
      routes: [
        {
          type: RouteType.V3,
          path: trade.swaps[0].route.tokenPath,
          inputAmount: trade.inputAmount,
          outputAmount: trade.outputAmount,
          percent: 100,
          pools: [v3Pool],
        },
      ],
      gasEstimate: BigInt(0),
      gasEstimateInUSD: CurrencyAmount.fromRawAmount(trade.route.input, 0),
    };
    return routerTrade;
  }

  private async getInfinityClTradeCommand(
    inputToken: ERC20Token | Native,
    outputToken: ERC20Token | Native,
    clPool: InfinityClPoolData,
    amountIn: ethers.BigNumber,
  ): Promise<SmartRouterTrade<TradeType>> {
    const inputCurrencyAmount = CurrencyAmount.fromRawAmount(
      inputToken,
      amountIn.toString(),
    );
    const inputTokenForPool = inputToken.isNative
      ? inputToken.wrapped
      : (inputToken as ERC20Token);
    const inputAmountForPool = CurrencyAmount.fromRawAmount(
      inputTokenForPool,
      amountIn.toString(),
    );
    const [outputCurrencyAmount] = await clPool.sdkPool.getOutputAmount(
      inputAmountForPool as any,
    );

    const routerTrade: SmartRouterTrade<TradeType> = {
      tradeType: TradeType.EXACT_INPUT,
      inputAmount: inputCurrencyAmount,
      outputAmount: outputCurrencyAmount,
      routes: [
        {
          type: RouteType.InfinityCL,
          path: [inputToken, outputToken],
          inputAmount: inputCurrencyAmount,
          outputAmount: outputCurrencyAmount,
          percent: 100,
          pools: [clPool],
        },
      ],
      gasEstimate: BigInt(0),
      gasEstimateInUSD: CurrencyAmount.fromRawAmount(inputToken, 0),
    };
    return routerTrade;
  }

  private getInfinityBinTradeCommand(
    inputToken: ERC20Token | Native,
    outputToken: ERC20Token | Native,
    binPool: SmartRouterInfinityBinPool,
    amountIn: ethers.BigNumber,
  ): SmartRouterTrade<TradeType> {
    const inputCurrencyAmount = CurrencyAmount.fromRawAmount(
      inputToken,
      amountIn.toString(),
    );

    const price = getBinPoolTokenPrice(
      {
        currencyX: binPool.currency0,
        currencyY: binPool.currency1,
        binStep: BigInt(binPool.binStep),
        activeId: BigInt(binPool.activeId),
      },
      inputToken,
    );
    const outputCurrencyAmount = price.quote(
      inputCurrencyAmount as any,
    ) as typeof inputCurrencyAmount;

    const routerTrade: SmartRouterTrade<TradeType> = {
      tradeType: TradeType.EXACT_INPUT,
      inputAmount: inputCurrencyAmount,
      outputAmount: outputCurrencyAmount,
      routes: [
        {
          type: RouteType.InfinityBIN,
          path: [inputToken, outputToken],
          inputAmount: inputCurrencyAmount,
          outputAmount: outputCurrencyAmount,
          percent: 100,
          pools: [binPool],
        },
      ],
      gasEstimate: BigInt(0),
      gasEstimateInUSD: CurrencyAmount.fromRawAmount(inputToken, 0),
    };
    return routerTrade;
  }

  private toDeadline(expirationInSecond: number) {
    return Math.floor((Date.now() + expirationInSecond * 1000) / 1000);
  }

  private createPercentFromString(percentString: string): Percent {
    const [_integerPart, decimalPart] = percentString.split(".");
    const decimalPlaces = decimalPart ? decimalPart.length : 0;
    const numerator = BigNumber.from(percentString.replace(".", ""));
    const denominator = BigNumber.from(10).pow(decimalPlaces + 2); // +2 to account for percentage

    return new Percent(numerator.toString(), denominator.toString());
  }
}
