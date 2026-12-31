import { ethers } from "ethers";
import axios, { AxiosProxyConfig } from "axios";
import Big from "big.js";
import { ISwapKyberswapInput } from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { TimeoutCache } from "@/electron/service/timeoutCache";

const KYBER_BASE_URL = "https://aggregator-api.kyberswap.com";
// the size of the small quote, 10% is for amounts where 1% is too small to swap
const LIST_REFERENCE_PERCENT = [1, 10];
// example: an output of 7 units can be 7.9 rounded down, that is too rough to compare with
const MIN_REFERENCE_AMOUNT_OUT = 100;
const TOO_MANY_REQUESTS_STATUS = 429;

export type ISwapTxData = {
  amountIn: string;
  amountInUsd: number;
  amountOut: string;
  amountOutUsd: number;
  data: string;
  routerAddress: string;
  gas: string;
  transactionValue: string;
};

export class KyberSwapClient {
  private platformFeeBps: number;
  private platformFeeWalletAddress: string;
  private referenceRateCache: TimeoutCache<Big>;
  private referenceRateInFlight: Map<string, Promise<Big>>;

  constructor(platformFeeBps: number, platformFeeWalletAddress: string) {
    this.platformFeeBps = platformFeeBps;
    this.platformFeeWalletAddress = platformFeeWalletAddress;
    this.referenceRateCache = new TimeoutCache<Big>(1000); // 1 second TTL
    this.referenceRateInFlight = new Map();
  }

  getSwapRoute = async (
    input: ISwapKyberswapInput,
    proxy?: AxiosProxyConfig,
  ): Promise<[any, Error | null]> => {
    const targetPath = `${KYBER_BASE_URL}/${input.chainKey}/api/v1/routes`;

    try {
      // Round amount to token decimal precision to avoid "fractional component exceeds decimals" error
      // Use Big.js to avoid floating point precision issues
      const roundedAmount = new Big(input.amount).toFixed(
        input.inputTokenDecimal,
        Big.roundDown,
      );

      // Convert amount to BigNumber and then to string to avoid scientific notation
      const amountInBigNumber = ethers.utils.parseUnits(
        roundedAmount,
        input.inputTokenDecimal,
      );
      const amountInString = amountInBigNumber.toString();

      let params: any = {
        tokenIn: input.inputTokenAddress,
        tokenOut: input.outputTokenAddress,
        amountIn: amountInString,
        includedSources: input.includedSources,
        excludedSources: input.excludedSources,
      };
      if (this.platformFeeBps > 0 && this.platformFeeWalletAddress) {
        let chargeFeeBy = "currency_in";
        if (input.isInputNativeToken) {
          chargeFeeBy = "currency_in";
        }
        if (input.isOutputNativeToken) {
          chargeFeeBy = "currency_out";
        }
        params = {
          ...params,
          isInBps: true,
          feeAmount: this.platformFeeBps,
          feeReceiver: this.platformFeeWalletAddress,
          chargeFeeBy: chargeFeeBy,
        };
      }

      const { data } = await axios.get(targetPath, {
        params,
        timeout: 10000,
        headers: { "x-client-id": "KeeperAgent" },
        proxy,
      });

      return [data?.data?.routeSummary, null];
    } catch (error: any) {
      logEveryWhere({
        message: `KyberSwap getSwapRoute error: status ${error?.response?.status}, ${error?.message}`,
      });
      return [null, new Error(error?.message)];
    }
  };

  private buildReferenceRateCacheKey = (
    input: ISwapKyberswapInput,
    amountIn: string,
  ): string =>
    [
      input.chainKey,
      input.inputTokenAddress,
      input.outputTokenAddress,
      input.includedSources,
      input.excludedSources,
      amountIn,
    ].join("-");

  private buildReferenceRouteParams = (
    input: ISwapKyberswapInput,
    amountIn: string,
  ): Record<string, unknown> => {
    const params: Record<string, unknown> = {
      tokenIn: input.inputTokenAddress,
      tokenOut: input.outputTokenAddress,
      amountIn,
      includedSources: input.includedSources,
      excludedSources: input.excludedSources,
    };
    if (this.platformFeeBps > 0 && this.platformFeeWalletAddress) {
      return {
        ...params,
        isInBps: true,
        feeAmount: this.platformFeeBps,
        feeReceiver: this.platformFeeWalletAddress,
        chargeFeeBy: input.isOutputNativeToken ? "currency_out" : "currency_in",
      };
    }
    return params;
  };

  // null when the amount is too small to get a useful quote
  private getReferenceRate = async (
    input: ISwapKyberswapInput,
    amountIn: string,
    proxy?: AxiosProxyConfig,
  ): Promise<Big | null> => {
    try {
      const { data } = await axios.get(
        `${KYBER_BASE_URL}/${input.chainKey}/api/v1/routes`,
        {
          params: this.buildReferenceRouteParams(input, amountIn),
          timeout: 10000,
          headers: { "x-client-id": "KeeperAgent" },
          proxy,
        },
      );
      const amountOut = new Big(data?.data?.routeSummary?.amountOut || 0);
      return amountOut.lt(MIN_REFERENCE_AMOUNT_OUT)
        ? null
        : amountOut.div(amountIn);
    } catch (error: any) {
      const status = error?.response?.status;
      const isRefused =
        status >= 400 && status < 500 && status !== TOO_MANY_REQUESTS_STATUS;
      if (isRefused) {
        return null; // example: "route not found"
      }
      throw error;
    }
  };

  private findReferenceRate = async (
    input: ISwapKyberswapInput,
    amountIn: string,
    cacheKey: string,
    proxy?: AxiosProxyConfig,
  ): Promise<Big> => {
    try {
      for (const percent of LIST_REFERENCE_PERCENT) {
        const referenceAmountIn = new Big(amountIn)
          .mul(percent)
          .div(100)
          .round(0, Big.roundDown);
        const referenceRate = referenceAmountIn.gt(0)
          ? await this.getReferenceRate(
              input,
              referenceAmountIn.toFixed(),
              proxy,
            )
          : null;
        if (referenceRate) {
          this.referenceRateCache.set(cacheKey, referenceRate);
          return referenceRate;
        }
      }
      throw new Error("the amount is too small to compare its price");
    } finally {
      this.referenceRateInFlight.delete(cacheKey);
    }
  };

  // swaps of the same amount at the same time share one request
  private resolveReferenceRate = (
    input: ISwapKyberswapInput,
    amountIn: string,
    proxy?: AxiosProxyConfig,
  ): Promise<Big> => {
    const cacheKey = this.buildReferenceRateCacheKey(input, amountIn);
    const cached = this.referenceRateCache.get(cacheKey);
    if (cached !== null) {
      return Promise.resolve(cached);
    }

    let inFlightPromise = this.referenceRateInFlight.get(cacheKey);
    if (!inFlightPromise) {
      inFlightPromise = this.findReferenceRate(
        input,
        amountIn,
        cacheKey,
        proxy,
      );
      this.referenceRateInFlight.set(cacheKey, inFlightPromise);
    }
    return inFlightPromise;
  };

  /**
   * Compares the price of the swap with the price of a small part of it.
   * Example: 10 USDC gives 100 MEME per USDC, 1000 USDC gives 80 per USDC => 20%.
   */
  getPriceImpact = async (
    input: ISwapKyberswapInput,
    routeSummary: any,
    proxy?: AxiosProxyConfig,
  ): Promise<[number | null, Error | null]> => {
    try {
      const { amountIn, amountOut } = routeSummary;
      const referenceRate = await this.resolveReferenceRate(
        input,
        amountIn,
        proxy,
      );
      const swapRate = new Big(amountOut).div(amountIn);
      const priceImpact = referenceRate
        .minus(swapRate)
        .div(referenceRate)
        .times(100)
        .toNumber();

      // a better price than the small quote is not an impact
      return [Math.max(priceImpact, 0), null];
    } catch (error: any) {
      return [
        null,
        new Error(`can not calculate price impact, ${error?.message}`),
      ];
    }
  };

  getSwapTxData = async (
    input: ISwapKyberswapInput,
    routeSummary: any,
    wallet: ethers.Wallet,
    proxy?: AxiosProxyConfig,
  ): Promise<[ISwapTxData | null, Error | null]> => {
    try {
      const targetPath = `${KYBER_BASE_URL}/${input.chainKey}/api/v1/route/build`;

      const requestBody = {
        routeSummary: routeSummary,
        sender: wallet.address,
        recipient: wallet.address,
        slippageTolerance: Math.round(input.slippage * 100), // because slippageTolerance is in bps (1/100 of 1%), input.slippage is in percentage
        deadline: this.toDeadline(input.dealineInSecond),
        source: "KeeperAgent",
      };

      const { data } = await axios.post(targetPath, requestBody, {
        timeout: 10000,
        headers: { "x-client-id": "KeeperAgent" },
        proxy,
      });
      const resData = data?.data;
      const txData: ISwapTxData = {
        amountIn: resData?.amountIn,
        amountInUsd: Number(resData?.amountInUsd),
        amountOut: resData?.amountOut,
        amountOutUsd: Number(resData?.amountOutUsd),
        data: resData?.data,
        routerAddress: resData?.routerAddress,
        gas: resData?.gas,
        transactionValue: resData?.transactionValue,
      };

      return [txData, null];
    } catch (error: any) {
      logEveryWhere({
        message: `KyberSwap getSwapTxData error: status ${error?.response?.status}, ${error?.message}`,
      });
      return [null, new Error(error?.message)];
    }
  };

  private toDeadline(expirationInSecond: number) {
    return Math.floor((Date.now() + expirationInSecond * 1000) / 1000);
  }
}
