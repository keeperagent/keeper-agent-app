import { BigNumber, Wallet, ethers } from "ethers";
import {
  Currency,
  CurrencyAmount,
  Ether,
  Percent,
  Token,
  TradeType,
} from "@uniswap/sdk-core";
import Big from "big.js";
import {
  SwapOptions,
  UniswapTrade,
  SwapRouter,
  UNIVERSAL_ROUTER_ADDRESS,
  UniversalRouterVersion,
  Permit2Permit,
} from "@uniswap/universal-router-sdk";
import {
  Pool as V4Pool,
  Trade as V4Trade,
  Route as V4Route,
} from "@uniswap/v4-sdk";
import { Pool, Trade as V3Trade, Route as V3Route } from "@uniswap/v3-sdk";
import { Trade as V2Trade, Route as V2Route, Pair } from "@uniswap/v2-sdk";
import { Trade as RouterTrade } from "@uniswap/router-sdk";
import {
  permit2Address,
  AllowanceProvider,
  PermitSingle,
  AllowanceTransfer,
} from "@uniswap/permit2-sdk";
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
import { logEveryWhere } from "@/electron/service/util";
import type { IStructuredLogPayload } from "@/electron/type";
import { PoolProvider } from "./poolProvider";

const nullAddress = "0x0000000000000000000000000000000000000000";
export const MAX_PERMIT_AMOUNT = ethers.BigNumber.from(2).pow(160).sub(1); // uint160 in Permit2
// many swaps share one permission, so it must live longer than the deadline of one swap
export const PERMIT_LIFETIME_SECOND = 30 * 60;

const ROBINHOOD_CHAIN_ID = 4663;

/* The Universal Router version actually deployed varies per chain — V2_0 is
the default this codebase was built around, but Robinhood Chain only has
V2_1_1/V2_1_2 deployed (no V2_0 at all) */
const getUniversalRouterVersion = (chainId: number): UniversalRouterVersion =>
  chainId === ROBINHOOD_CHAIN_ID
    ? UniversalRouterVersion.V2_1_1
    : UniversalRouterVersion.V2_0;

export class SwapOnUniswap {
  private chainId: number;
  private listNodeEndpoint: string[];
  private evmProvider: EVMProvider;
  private poolProvider: PoolProvider;

  constructor(_chainId: number, _listNodeEndpoint: string[]) {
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

    if (input.inputTokenAddress === nullAddress) {
      input.isInputNativeToken = true;
    }
    if (input.outputTokenAddress === nullAddress) {
      input.isOutputNativeToken = true;
    }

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
      message: `Executing Uniswap trade with wallet ${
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

    if (input.inputTokenAddress === nullAddress) {
      input.isInputNativeToken = true;
    }
    if (input.outputTokenAddress === nullAddress) {
      input.isOutputNativeToken = true;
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

      if (input.isInputNativeToken) {
        input.inputTokenDecimal = Ether.onChain(this.chainId)?.decimals;
      } else {
        if (
          poolType === POOL_TYPE.UNISWAP_V4_POOL &&
          input.inputTokenAddress === nullAddress
        ) {
          input.inputTokenDecimal = Ether.onChain(this.chainId)?.decimals;
        } else {
          input.inputTokenDecimal = await this.evmProvider.getTokenDecimal(
            [provider.connection.url],
            input.inputTokenAddress,
          );
        }
      }

      if (input.isOutputNativeToken) {
        input.outputTokenDecimal = Ether.onChain(this.chainId)?.decimals;
      } else {
        if (
          poolType === POOL_TYPE.UNISWAP_V4_POOL &&
          input.outputTokenAddress === nullAddress
        ) {
          input.outputTokenDecimal = Ether.onChain(this.chainId)?.decimals;
        } else {
          input.outputTokenDecimal = await this.evmProvider.getTokenDecimal(
            [provider.connection.url],
            input.outputTokenAddress,
          );
        }
      }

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
  ): Promise<[Permit2Permit | undefined, Error | null]> {
    if (input.isInputNativeToken) {
      return [undefined, null];
    }

    // get permit signature for swap
    const allowanceProvider = new AllowanceProvider(
      provider,
      permit2Address(this.chainId),
    );
    let inputTokenPermit: Permit2Permit | undefined = undefined;
    const {
      amount: permitAmount,
      expiration,
      nonce,
    } = await allowanceProvider.getAllowanceData(
      input.inputTokenAddress,
      wallet?.address,
      UNIVERSAL_ROUTER_ADDRESS(
        getUniversalRouterVersion(this.chainId),
        this.chainId,
      ),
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
          amount: approvalAmount,
          expiration: this.toDeadline(PERMIT_LIFETIME_SECOND),
          nonce,
        },
        spender: UNIVERSAL_ROUTER_ADDRESS(
          getUniversalRouterVersion(this.chainId),
          this.chainId,
        ),
        sigDeadline: this.toDeadline(input.dealineInSecond),
      };

      const { domain, types, values } = AllowanceTransfer.getPermitData(
        permitSingle,
        permit2Address(this.chainId),
        this.chainId,
      );
      const permitSignature = await wallet._signTypedData(
        domain,
        types,
        values,
      );
      inputTokenPermit = {
        ...permitSingle,
        signature: permitSignature,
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

    const inputTokenContract = new ethers.Contract(
      input.inputTokenAddress,
      ERC20_ABI,
      wallet,
    );
    const approvalAmount = await inputTokenContract?.allowance(
      wallet?.address,
      permit2Address(this.chainId),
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
        spenderAddress: permit2Address(this.chainId),
        gasPrice,
        name: "Uniswap approval",
        timeout,
      });
    }

    return [approvalTxHash, null];
  }

  private getSwapToken(input: ISwapEVMInput): [Token, Token] {
    const inputToken = new Token(
      this.chainId,
      input?.inputTokenAddress,
      input.inputTokenDecimal,
    );

    const outputToken = new Token(
      this.chainId,
      input?.outputTokenAddress,
      input.outputTokenDecimal,
    );

    return [inputToken, outputToken];
  }

  // return [txHash, error]
  private async executeSwap(
    input: ISwapEVMInput,
    wallet: Wallet,
    inputTokenPermit: Permit2Permit | undefined,
    timeout: number,
    logInfo: IStructuredLogPayload,
  ): Promise<[string | null, Error | null, string | null]> {
    const [inputToken, outputToken] = this.getSwapToken(input);
    const amountIn = toTokenUnits(input.amount, input.inputTokenDecimal);

    const nativeToken = Ether.onChain(this.chainId);
    const tokenUsedAsInput = input.isInputNativeToken
      ? nativeToken
      : inputToken;
    const tokenUsedAsOutput = input.isOutputNativeToken
      ? nativeToken
      : outputToken;

    const options: SwapOptions = {
      slippageTolerance: this.createPercentFromString(
        input.slippage?.toString(),
      ),
      deadlineOrPreviousBlockhash: this.toDeadline(input.dealineInSecond),
      recipient: wallet?.address,
      inputTokenPermit,
      urVersion: getUniversalRouterVersion(this.chainId),
    };

    // the same endpoint from the quote to the result
    const provider = wallet.provider as ethers.providers.JsonRpcProvider;

    let tradeCommand: UniswapTrade | null = null;
    let isZeroToOne = true; // is swap from token0 to token1
    let priceBeforeSwap = 0;
    if (input.poolType === POOL_TYPE.UNISWAP_V3_POOL) {
      const [pool, v3PoolErr] = await this.poolProvider.getUniV3Pool(
        inputToken,
        outputToken,
        input.poolAddress,
        provider,
      );
      if (v3PoolErr || !pool) {
        return [null, v3PoolErr, null];
      }

      if (inputToken.address === pool.token1.address) {
        isZeroToOne = false; // swap from token1 to token0
      }

      tradeCommand = await this.getUniV3TradeCommand(
        tokenUsedAsInput,
        tokenUsedAsOutput,
        pool,
        amountIn,
        options,
      );
    } else if (input.poolType === POOL_TYPE.UNISWAP_V4_POOL) {
      const [pool, v4PoolErr] = await this.poolProvider.getUniV4Pool(
        inputToken.address === nullAddress ? nativeToken : inputToken,
        outputToken.address === nullAddress ? nativeToken : outputToken,
        input.poolAddress,
        provider,
      );
      if (v4PoolErr || !pool) {
        return [null, v4PoolErr, null];
      }

      const deltaDecimal = pool.token0.decimals - pool.token1.decimals;
      priceBeforeSwap = this.sqrtPriceX96ToPrice(
        Big(pool.sqrtRatioX96.toString()),
        deltaDecimal,
      );
      if (priceBeforeSwap === 0) {
        return [
          null,
          Error(
            `can not get price before swap, sqrtRatioX96: ${pool.sqrtRatioX96.toString()}, deltaDecimal: ${deltaDecimal}`,
          ),
          null,
        ];
      }

      if (pool.token1.isNative && outputToken.address === nullAddress) {
        isZeroToOne = false; // swap from token1 to token0
      } else if (inputToken.address === (pool.token1 as Token).address) {
        isZeroToOne = false; // swap from token1 to token0
      }

      tradeCommand = await this.getUniV4TradeCommand(
        tokenUsedAsInput,
        tokenUsedAsOutput,
        pool,
        amountIn,
        options,
      );
    } else if (input.poolType === POOL_TYPE.UNISWAP_V2_POOL) {
      const [pool, v2PoolErr] = await this.poolProvider.getUniV2Pool(
        inputToken,
        outputToken,
        input.poolAddress,
        provider,
      );
      if (v2PoolErr || !pool) {
        return [null, v2PoolErr, null];
      }

      if (inputToken.address === pool.token1.address) {
        isZeroToOne = false; // swap from token1 to token0
      }

      tradeCommand = this.getUniV2TradeCommand(
        tokenUsedAsInput,
        tokenUsedAsOutput,
        pool,
        amountIn,
        options,
      );
    }
    if (tradeCommand === null) {
      return [null, Error("can not build trade"), null];
    }

    let priceImpact = Math.abs(
      Number(tradeCommand.trade.priceImpact?.toSignificant(2)),
    );

    // Uniswap V4 may return weird price impact, so we calculate it manually
    if (input.poolType === POOL_TYPE.UNISWAP_V4_POOL) {
      let priceAfterSwap = Number(
        tradeCommand.trade
          .worstExecutionPrice(options.slippageTolerance)
          .toSignificant(2),
      );
      if (priceAfterSwap === 0) {
        return [
          null,
          Error(
            `can not get price after swap, poolAddress: ${input.poolAddress}`,
          ),
          null,
        ];
      }

      if (!isZeroToOne) {
        priceAfterSwap = 1 / priceAfterSwap;
      }

      const deltaPrice = priceAfterSwap - priceBeforeSwap;
      priceImpact = Math.abs((deltaPrice / priceBeforeSwap) * 100);
    }

    logEveryWhere({
      campaignId: logInfo.campaignId,
      workflowId: logInfo.workflowId,
      message: `Executing Uniswap trade with price impact: ${priceImpact}%, slippage: ${input.slippage}%`,
    });

    const priceImpactErr = checkPriceImpact(
      "Uniswap",
      priceImpact,
      input.priceImpact,
    );
    if (priceImpactErr) {
      return [null, priceImpactErr, null];
    }

    const urVersion = getUniversalRouterVersion(this.chainId);
    // options holds the signed permit: without it the router cannot take the token
    const params = SwapRouter.swapCallParameters(tradeCommand.trade, options);

    const toAddress = UNIVERSAL_ROUTER_ADDRESS(urVersion, this.chainId);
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

    const outputAmount = tradeCommand.trade.outputAmount.toExact();

    const { hash, error } = await sendEvmTransaction({
      wallet,
      request: txRequest,
      name: "Uniswap swap",
      shouldWait: input.shouldWaitTransactionComfirmed,
      timeout,
    });
    return [hash, error, outputAmount];
  }

  private getUniV2TradeCommand(
    inputToken: Token | Ether,
    outputToken: Token | Ether,
    pair: Pair,
    amountIn: ethers.BigNumber,
    options: SwapOptions,
  ): UniswapTrade {
    const swapRoute = new V2Route([pair], inputToken, outputToken);
    const trade = new V2Trade(
      swapRoute,
      CurrencyAmount.fromRawAmount(inputToken, amountIn.toString()),
      TradeType.EXACT_INPUT,
    );

    const buildedTrade = this.buildTrade([trade]);
    const uniswapTrade = new UniswapTrade(buildedTrade, options);
    return uniswapTrade;
  }

  private async getUniV3TradeCommand(
    inputToken: Token | Ether,
    outputToken: Token | Ether,
    pool: Pool,
    amountIn: ethers.BigNumber,
    options: SwapOptions,
  ): Promise<UniswapTrade> {
    const swapRoute = new V3Route([pool], inputToken, outputToken);
    const trade = await V3Trade.fromRoute(
      swapRoute,
      CurrencyAmount.fromRawAmount(inputToken, amountIn.toString()),
      TradeType.EXACT_INPUT,
    );

    const buildedTrade = this.buildTrade([trade]);
    const uniswapTrade = new UniswapTrade(buildedTrade, options);
    return uniswapTrade;
  }

  private async getUniV4TradeCommand(
    inputToken: Token | Ether,
    outputToken: Token | Ether,
    pool: V4Pool,
    amountIn: ethers.BigNumber,
    options: SwapOptions,
  ): Promise<UniswapTrade> {
    const swapRoute = new V4Route([pool], inputToken, outputToken);
    const trade = await V4Trade.fromRoute(
      swapRoute,
      CurrencyAmount.fromRawAmount(inputToken, amountIn.toString()),
      TradeType.EXACT_INPUT,
    );

    const buildedTrade = this.buildTrade([trade]);
    const uniswapTrade = new UniswapTrade(buildedTrade, options);
    return uniswapTrade;
  }

  private buildTrade(
    trades: (
      | V2Trade<Currency, Currency, TradeType>
      | V3Trade<Currency, Currency, TradeType>
      | V4Trade<Currency, Currency, TradeType>
    )[],
  ): RouterTrade<Currency, Currency, TradeType> {
    const routerTrade = new RouterTrade({
      v2Routes: trades
        .filter((trade) => trade instanceof V2Trade)
        .map((trade) => ({
          routev2: trade.route as V2Route<Currency, Currency>,
          inputAmount: trade.inputAmount,
          outputAmount: trade.outputAmount,
        })),
      v3Routes: trades
        .filter((trade) => trade instanceof V3Trade)
        .map((trade) => ({
          routev3: trade.route as V3Route<Currency, Currency>,
          inputAmount: trade.inputAmount,
          outputAmount: trade.outputAmount,
        })),
      v4Routes: trades
        .filter((trade) => trade instanceof V4Trade)
        .map((trade) => ({
          routev4: trade.route as V4Route<Currency, Currency>,
          inputAmount: trade.inputAmount,
          outputAmount: trade.outputAmount,
        })),
      tradeType: trades[0].tradeType,
      mixedRoutes: [],
    });

    return routerTrade;
  }

  private toDeadline(expirationInSecond: number) {
    return Math.floor((Date.now() + expirationInSecond * 1000) / 1000);
  }

  private createPercentFromString(percentString: string): Percent {
    const [, decimalPart] = percentString.split(".");
    const decimalPlaces = decimalPart ? decimalPart.length : 0;
    const numerator = BigNumber.from(percentString.replace(".", ""));
    const denominator = BigNumber.from(10).pow(decimalPlaces + 2); // +2 to account for percentage

    return new Percent(numerator.toString(), denominator.toString());
  }

  private sqrtPriceX96ToPrice = (
    sqrtPriceX96: Big,
    deltaDecimal: number,
  ): number => {
    const Q96 = Big(2).pow(96);
    const price = Big(sqrtPriceX96).div(Q96);
    const squared = price.times(price);
    const result = squared.times(Big(10).pow(deltaDecimal));
    return Number(result.toString());
  };
}
