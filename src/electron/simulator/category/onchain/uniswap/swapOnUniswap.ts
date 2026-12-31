import { BigNumber, Wallet, ethers } from "ethers";
import {
  Currency,
  CurrencyAmount,
  Ether,
  Percent,
  Token,
  TradeType,
} from "@uniswap/sdk-core";
import {
  SwapOptions,
  SwapRouter,
  UNIVERSAL_ROUTER_ADDRESS,
  UniversalRouterVersion,
  Permit2Permit,
} from "@uniswap/universal-router-sdk";
import { Trade as V4Trade, Route as V4Route } from "@uniswap/v4-sdk";
import { Trade as V3Trade, Route as V3Route } from "@uniswap/v3-sdk";
import { Trade as V2Trade, Route as V2Route } from "@uniswap/v2-sdk";
import { Trade as RouterTrade } from "@uniswap/router-sdk";
import {
  permit2Address,
  AllowanceProvider,
  PermitSingle,
  AllowanceTransfer,
} from "@uniswap/permit2-sdk";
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
  UNISWAP_V4_POOL_KEY,
} from "@/electron/simulator/category/onchain/transaction/evmQuote";
import { logEveryWhere } from "@/electron/service/util";
import type { IStructuredLogPayload } from "@/electron/type";
import { getUniswapAddress, PoolProvider } from "./poolProvider";

const nullAddress = "0x0000000000000000000000000000000000000000";
export const MAX_PERMIT_AMOUNT = ethers.BigNumber.from(2).pow(160).sub(1); // uint160 in Permit2
// many swaps share one permission, so it must live longer than the deadline of one swap
export const PERMIT_LIFETIME_SECOND = 30 * 60;

const ROBINHOOD_CHAIN_ID = 4663;

const PLATFORM_FEE = new Percent(PLATFORM_SWAP_FEE_BPS, 10_000);
const PERCENT_AFTER_FEE = new Percent(10_000 - PLATFORM_SWAP_FEE_BPS, 10_000);

/* The Universal Router version actually deployed varies per chain — V2_0 is
the default this codebase was built around, but Robinhood Chain only has
V2_1_1/V2_1_2 deployed (no V2_0 at all) */
const getUniversalRouterVersion = (chainId: number): UniversalRouterVersion =>
  chainId === ROBINHOOD_CHAIN_ID
    ? UniversalRouterVersion.V2_1_1
    : UniversalRouterVersion.V2_0;

type IRouterTrade = RouterTrade<Currency, Currency, TradeType>;

type IPoolSwap = {
  getAmountOut: IGetAmountOut;
  buildTrade: (amountIn: BigNumber, amountOut: BigNumber) => IRouterTrade;
};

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
    const wallet = getEvmWallet(privateKey, provider);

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
    numberOfSwap: number,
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
    const approvedAmount: BigNumber = await inputTokenContract?.allowance(
      wallet?.address,
      permit2Address(this.chainId),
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

    const isInputFee = isFeeFromInputToken(
      input,
      this.chainId,
      nativeToken.wrapped.address,
    );
    const inputFee = isInputFee ? getInputTokenFee(amountIn) : zero;
    const swapAmount = amountIn.sub(inputFee);

    const slippage = this.createPercentFromString(input.slippage?.toString());
    const options: SwapOptions = {
      slippageTolerance: slippage,
      deadlineOrPreviousBlockhash: this.toDeadline(input.dealineInSecond),
      recipient: wallet?.address,
      inputTokenPermit,
      urVersion: getUniversalRouterVersion(this.chainId),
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
      message: `Executing Uniswap trade with price impact: ${priceImpactText}, slippage: ${input.slippage}%`,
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
    const params = SwapRouter.swapCallParameters(trade, options);
    const calldata = isInputFee
      ? addInputTokenFee(params.calldata, input, inputFee)
      : params.calldata;

    const toAddress = UNIVERSAL_ROUTER_ADDRESS(urVersion, this.chainId);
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
      name: "Uniswap swap",
      shouldWait: input.shouldWaitTransactionComfirmed,
      timeout,
    });
    return [hash, error, outputAmount];
  }

  private async getPoolSwap(
    input: ISwapEVMInput,
    inputToken: Token | Ether,
    outputToken: Token | Ether,
    provider: ethers.providers.JsonRpcProvider,
  ): Promise<[IPoolSwap | null, Error | null]> {
    const toInputAmount = (amount: BigNumber) =>
      CurrencyAmount.fromRawAmount(inputToken, amount.toString());
    const toOutputAmount = (amount: BigNumber) =>
      CurrencyAmount.fromRawAmount(outputToken, amount.toString());

    if (input.poolType === POOL_TYPE.UNISWAP_V3_POOL) {
      const [pool, err] = await this.poolProvider.getUniV3Pool(
        inputToken.wrapped,
        outputToken.wrapped,
        input.poolAddress,
        provider,
      );
      if (err || !pool) {
        return [null, err];
      }
      const route = new V3Route([pool], inputToken, outputToken);
      return [
        {
          getAmountOut: (amountIn) =>
            quoteV3Pool({
              provider,
              quoterAddress: getUniswapAddress(this.chainId).quoterAddress,
              amountIn,
              tokenIn: inputToken.wrapped.address,
              tokenOut: outputToken.wrapped.address,
              fee: pool.fee,
            }),
          buildTrade: (amountIn, amountOut) =>
            this.buildTrade([
              V3Trade.createUncheckedTrade({
                route,
                inputAmount: toInputAmount(amountIn),
                outputAmount: toOutputAmount(amountOut),
                tradeType: TradeType.EXACT_INPUT,
              }),
            ]),
        },
        null,
      ];
    }

    if (input.poolType === POOL_TYPE.UNISWAP_V4_POOL) {
      const quoterAddress = getUniswapAddress(this.chainId).v4QuoterAddress;
      if (!quoterAddress) {
        return [null, Error("Uniswap V4 is not supported on this chain")];
      }
      const [pool, err] = await this.poolProvider.getUniV4Pool(
        inputToken.wrapped,
        outputToken.wrapped,
        input.poolAddress,
        provider,
      );
      if (err || !pool) {
        return [null, err];
      }
      const route = new V4Route([pool], inputToken, outputToken);
      return [
        {
          getAmountOut: (amountIn) =>
            quotePoolKey({
              provider,
              quoterAddress,
              amountIn,
              poolKeyFields: UNISWAP_V4_POOL_KEY,
              poolKey: pool.poolKey,
              isZeroForOne: route.pathInput.equals(pool.currency0),
            }),
          buildTrade: (amountIn, amountOut) =>
            this.buildTrade([
              V4Trade.createUncheckedTrade({
                route,
                inputAmount: toInputAmount(amountIn),
                outputAmount: toOutputAmount(amountOut),
                tradeType: TradeType.EXACT_INPUT,
              }),
            ]),
        },
        null,
      ];
    }

    if (input.poolType === POOL_TYPE.UNISWAP_V2_POOL) {
      const [pair, err] = await this.poolProvider.getUniV2Pool(
        inputToken.wrapped,
        outputToken.wrapped,
        input.poolAddress,
        provider,
      );
      if (err || !pair) {
        return [null, err];
      }
      const route = new V2Route([pair], inputToken, outputToken);
      const getTrade = (amountIn: BigNumber) =>
        new V2Trade(route, toInputAmount(amountIn), TradeType.EXACT_INPUT);
      return [
        {
          getAmountOut: async (amountIn) => {
            try {
              const { outputAmount } = getTrade(amountIn);
              return BigNumber.from(outputAmount.quotient.toString());
            } catch {
              return null; // the amount is too small for this pool
            }
          },
          buildTrade: (amountIn) => this.buildTrade([getTrade(amountIn)]),
        },
        null,
      ];
    }

    return [null, Error("can not build trade")];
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
    const [, decimalPart] = percentString.split(".");
    const decimalPlaces = decimalPart ? decimalPart.length : 0;
    const numerator = BigNumber.from(percentString.replace(".", ""));
    const denominator = BigNumber.from(10).pow(decimalPlaces + 2); // +2 to account for percentage

    return new Percent(numerator.toString(), denominator.toString());
  }
}
