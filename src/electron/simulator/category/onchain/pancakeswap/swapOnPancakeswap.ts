import { ChainId } from "@pancakeswap/chains";
import { BigNumber, Wallet, ethers } from "ethers";
import {
  CurrencyAmount,
  ERC20Token,
  Native,
  Percent,
  TradeType,
} from "@pancakeswap/sdk";
import {
  PoolType,
  RouteType,
  SmartRouterTrade,
  Pool,
  V3_QUOTER_ADDRESSES,
} from "@pancakeswap/smart-router";
import {
  INFI_BIN_QUOTER_ADDRESSES,
  INFI_CL_QUOTER_ADDRESSES,
} from "@pancakeswap/infinity-sdk";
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
import { EVMProvider } from "@/electron/simulator/category/onchain/evm";
import { getEvmWallet } from "@/electron/simulator/category/onchain/util";
import {
  PLATFORM_EVM_WALLET,
  PLATFORM_SWAP_FEE_BPS,
  POOL_TYPE,
} from "@/electron/constant";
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
import {
  addInputTokenFee,
  getInputTokenFee,
  isFeeFromInputToken,
} from "@/electron/simulator/category/onchain/transaction/evmSwapFee";
import { runManySwaps } from "@/electron/simulator/category/onchain/transaction/manySwaps";
import {
  checkPriceImpact,
  getPriceImpact,
} from "@/electron/simulator/category/onchain/transaction/priceImpact";
import {
  IGetAmountOut,
  quotePoolKey,
  quoteV3Pool,
  PANCAKESWAP_INFINITY_POOL_KEY,
} from "@/electron/simulator/category/onchain/transaction/evmQuote";
import {
  MAX_PERMIT_AMOUNT,
  PERMIT_LIFETIME_SECOND,
} from "@/electron/simulator/category/onchain/uniswap/swapOnUniswap";
import { logEveryWhere } from "@/electron/service/util";
import type { IStructuredLogPayload } from "@/electron/type";

type AddressType = `0x${string}`;

const PLATFORM_FEE = new Percent(PLATFORM_SWAP_FEE_BPS, 10_000);
const PERCENT_AFTER_FEE = new Percent(10_000 - PLATFORM_SWAP_FEE_BPS, 10_000);

type IRouterTrade = SmartRouterTrade<TradeType>;

// what the swap needs from a pool, the same for V2, V3 and Infinity
type IPoolSwap = {
  getAmountOut: IGetAmountOut;
  buildTrade: (amountIn: BigNumber, amountOut: BigNumber) => IRouterTrade;
};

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
    // the zero address is BNB
    if (input.inputTokenAddress === ethers.constants.AddressZero) {
      input.isInputNativeToken = true;
    }
    if (input.outputTokenAddress === ethers.constants.AddressZero) {
      input.isOutputNativeToken = true;
    }

    const wallet = getEvmWallet(privateKey, provider);
    await this.checkApprovalForPermit2Contract(
      input,
      wallet,
      provider,
      timeout,
      numberOfTransaction,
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

    // the zero address is BNB
    if (input.inputTokenAddress === ethers.constants.AddressZero) {
      input.isInputNativeToken = true;
    }
    if (input.outputTokenAddress === ethers.constants.AddressZero) {
      input.isOutputNativeToken = true;
    }

    const wallet = getEvmWallet(privateKey, provider);
    await this.checkApprovalForPermit2Contract(
      input,
      wallet,
      provider,
      timeout,
      1,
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
    numberOfSwap: number,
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
    const approvedAmount: BigNumber = await inputTokenContract?.allowance(
      wallet?.address,
      permit2Address,
    );
    const tokenDecimal = await this.evmProvider.getTokenDecimal(
      [provider.connection.url],
      input.inputTokenAddress,
    );
    const neededAmount = toTokenUnits(input.amount, tokenDecimal).mul(
      numberOfSwap,
    );
    let approvalTxHash: string | null = null;
    let gasPrice = input?.gasPrice || ethers.BigNumber.from(0);
    if (!input.isUseCustomGasPrice) {
      const suggestedGasFee = await provider?.getFeeData();
      gasPrice = suggestedGasFee.gasPrice || ethers.BigNumber.from(0);
    }

    if (approvedAmount.lt(neededAmount)) {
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

    const isInputFee = isFeeFromInputToken(
      input,
      this.chainId,
      nativeToken.wrapped.address,
    );
    const inputFee = isInputFee ? getInputTokenFee(amountIn) : zero;
    const swapAmount = amountIn.sub(inputFee);

    const slippage = this.createPercentFromString(input.slippage?.toString());
    const options: PancakeSwapOptions = {
      slippageTolerance: slippage,
      deadlineOrPreviousBlockhash: this.toDeadline(input.dealineInSecond),
      recipient: wallet?.address as AddressType,
      inputTokenPermit,
    };

    if (!isInputFee) {
      options.fee = { fee: PLATFORM_FEE, recipient: PLATFORM_EVM_WALLET };
      options.slippageTolerance = this.addFeeToSlippage(slippage);
    }

    // the same endpoint from the quote to the result
    const provider = wallet.provider as ethers.providers.JsonRpcProvider;

    const [poolSwap, poolErr] = await this.getPoolSwap(
      input,
      tokenUsedAsInput,
      tokenUsedAsOutput,
      provider,
    );
    if (poolErr || !poolSwap) {
      return [null, poolErr || Error("can not build trade"), null];
    }
    const amountOut = await poolSwap.getAmountOut(swapAmount);
    if (!amountOut || amountOut.isZero()) {
      return [null, Error("the pool can not swap this amount"), null];
    }
    const trade = poolSwap.buildTrade(swapAmount, amountOut);

    const priceImpact = input.priceImpact
      ? await getPriceImpact(swapAmount, amountOut, poolSwap.getAmountOut)
      : null; // no limit, no need for one more request
    const priceImpactText =
      priceImpact === null ? "not checked" : `${priceImpact.toFixed(2)}%`;
    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Executing Pancakeswap trade with price impact: ${priceImpactText}, slippage: ${input.slippage}%`,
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
      trade,
      options,
    );
    const calldata = isInputFee
      ? addInputTokenFee(params.calldata, input, inputFee)
      : params.calldata;

    const toAddress = getUniversalRouterAddress(this.chainId as any);
    let gasLimit = input.gasLimit;
    const transactionValue = input.isInputNativeToken ? amountIn : zero;
    const [estimatedGasLimit, errGasLimit] = await estimateEvmGas(provider, {
      to: toAddress,
      data: calldata,
      from: wallet?.address,
      value: transactionValue.toString(),
    });
    if (errGasLimit) {
      return [null, errGasLimit, null];
    }
    if (!input.isUseCustomGasLimit && estimatedGasLimit !== null) {
      gasLimit = estimatedGasLimit.mul(3).div(2);
    }

    const gasFee = await getEvmGasFee(provider, input);
    const txRequest: ethers.providers.TransactionRequest = {
      data: calldata,
      to: toAddress,
      value: transactionValue,
      from: wallet?.address,
      ...gasFee,
      gasLimit,
    };

    const outputAmount = (
      isInputFee
        ? trade.outputAmount
        : trade.outputAmount.multiply(PERCENT_AFTER_FEE)
    ).toExact();

    const { hash, error } = await sendEvmTransaction({
      wallet,
      request: txRequest,
      name: "Pancakeswap swap",
      shouldWait: input.shouldWaitTransactionComfirmed,
      timeout,
    });
    return [hash, error, outputAmount];
  }

  private async getPoolSwap(
    input: ISwapEVMInput,
    inputToken: ERC20Token | Native,
    outputToken: ERC20Token | Native,
    provider: ethers.providers.JsonRpcProvider,
  ): Promise<[IPoolSwap | null, Error | null]> {
    if (input.poolType === POOL_TYPE.PANCAKESWAP_V3_POOL) {
      const [pool, err] = await this.poolProvider.getPancakeV3Pool(
        inputToken.wrapped,
        outputToken.wrapped,
        input.poolAddress,
        provider,
      );
      if (err || !pool) {
        return [null, err];
      }
      const routerPool: Pool = {
        type: PoolType.V3,
        token0: pool.token0,
        token1: pool.token1,
        fee: pool.fee,
        sqrtRatioX96: pool.sqrtRatioX96,
        liquidity: pool.liquidity,
        tick: pool.tickCurrent,
        address: input.poolAddress as AddressType,
        token0ProtocolFee: new Percent(0, 100),
        token1ProtocolFee: new Percent(0, 100),
      };

      return [
        {
          getAmountOut: (amountIn) =>
            quoteV3Pool({
              provider,
              quoterAddress: (
                V3_QUOTER_ADDRESSES as Record<number, AddressType>
              )[this.chainId],
              amountIn,
              tokenIn: inputToken.wrapped.address,
              tokenOut: outputToken.wrapped.address,
              fee: pool.fee,
            }),
          buildTrade: (amountIn, amountOut) =>
            this.buildTrade(
              RouteType.V3,
              routerPool,
              [inputToken, outputToken],
              [amountIn, amountOut],
            ),
        },
        null,
      ];
    }

    if (input.poolType === POOL_TYPE.PANCAKESWAP_V2_POOL) {
      const [pair, err] = await this.poolProvider.getPancakeV2Pool(
        inputToken.wrapped,
        outputToken.wrapped,
        input.poolAddress,
        provider,
      );
      if (err || !pair) {
        return [null, err];
      }
      const routerPool: Pool = {
        type: PoolType.V2,
        reserve0: pair.reserve0,
        reserve1: pair.reserve1,
      };

      return [
        {
          getAmountOut: async (amountIn) => {
            try {
              const [outputAmount] = pair.getOutputAmount(
                CurrencyAmount.fromRawAmount(
                  inputToken.wrapped,
                  amountIn.toString(),
                ),
              );
              return BigNumber.from(outputAmount.quotient.toString());
            } catch {
              return null; // the amount is too small for this pool
            }
          },
          buildTrade: (amountIn, amountOut) =>
            this.buildTrade(
              RouteType.V2,
              routerPool,
              [inputToken, outputToken],
              [amountIn, amountOut],
            ),
        },
        null,
      ];
    }

    const isClPool = input.poolType === POOL_TYPE.PANCAKESWAP_INFINITY_CL_POOL;
    const getInfinityPool = isClPool
      ? this.poolProvider.getInfinityClPool
      : this.poolProvider.getInfinityBinPool;
    const [infinityPool, err] = await getInfinityPool(
      input.poolAddress,
      inputToken.wrapped,
      outputToken.wrapped,
      provider,
    );
    if (err || !infinityPool) {
      return [null, err];
    }

    const { pool, poolKey } = infinityPool;
    const quoterAddress = (
      (isClPool
        ? INFI_CL_QUOTER_ADDRESSES
        : INFI_BIN_QUOTER_ADDRESSES) as Record<number, AddressType>
    )[this.chainId];

    return [
      {
        getAmountOut: (amountIn) =>
          quotePoolKey({
            provider,
            quoterAddress,
            amountIn,
            poolKeyFields: PANCAKESWAP_INFINITY_POOL_KEY,
            poolKey,
            isZeroForOne: pool.currency0.wrapped.equals(inputToken.wrapped),
          }),
        buildTrade: (amountIn, amountOut) =>
          this.buildTrade(
            isClPool ? RouteType.InfinityCL : RouteType.InfinityBIN,
            pool,
            [inputToken, outputToken],
            [amountIn, amountOut],
          ),
      },
      null,
    ];
  }

  private buildTrade(
    routeType: RouteType,
    pool: Pool,
    [inputToken, outputToken]: [ERC20Token | Native, ERC20Token | Native],
    [amountIn, amountOut]: [BigNumber, BigNumber],
  ): IRouterTrade {
    const inputAmount = CurrencyAmount.fromRawAmount(
      inputToken,
      amountIn.toString(),
    );
    const outputAmount = CurrencyAmount.fromRawAmount(
      outputToken,
      amountOut.toString(),
    );
    return {
      tradeType: TradeType.EXACT_INPUT,
      inputAmount,
      outputAmount,
      routes: [
        {
          type: routeType,
          path: [inputToken, outputToken],
          inputAmount,
          outputAmount,
          percent: 100,
          pools: [pool],
        },
      ],
      gasEstimate: BigInt(0),
      gasEstimateInUSD: CurrencyAmount.fromRawAmount(inputToken, 0),
    };
  }

  private toDeadline(expirationInSecond: number) {
    return Math.floor((Date.now() + expirationInSecond * 1000) / 1000);
  }

  /**
   * The router takes our fee first, then checks the minimum amount of the user.
   * Without this, a slippage of 0.3% has no room left after a fee of 0.3%.
   * Example: slippage 1%, fee 0.3% => 1.304%, the user is still protected at 1%.
   */
  private addFeeToSlippage(slippage: Percent): Percent {
    const { numerator, denominator } = slippage
      .add(PLATFORM_FEE)
      .divide(PERCENT_AFTER_FEE);
    return new Percent(numerator, denominator);
  }

  private createPercentFromString(percentString: string): Percent {
    const [_integerPart, decimalPart] = percentString.split(".");
    const decimalPlaces = decimalPart ? decimalPart.length : 0;
    const numerator = BigNumber.from(percentString.replace(".", ""));
    const denominator = BigNumber.from(10).pow(decimalPlaces + 2); // +2 to account for percentage

    return new Percent(numerator.toString(), denominator.toString());
  }
}
