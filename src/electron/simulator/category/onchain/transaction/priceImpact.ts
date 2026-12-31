import { BigNumber } from "ethers";
import Big from "big.js";
import type { IGetAmountOut } from "./evmQuote";

// the size of the small swap, 10% is for amounts where 1% is too small
const LIST_REFERENCE_PERCENT = [1, 10];
// example: an output of 7 units can be 7.9 rounded down, that is too rough to compare with
const MIN_REFERENCE_AMOUNT_OUT = 100;

/**
 * Compares the price of the swap with the price of a small part of it, null when that is not possible.
 * Example: 10 USDC gives 100 MEME per USDC, 1000 USDC gives 80 per USDC => 20%.
 * Both prices have the fee of the pool inside, so this fee is not counted as an impact.
 */
export const getPriceImpact = async (
  amountIn: BigNumber,
  amountOut: BigNumber,
  getAmountOut: IGetAmountOut,
): Promise<number | null> => {
  const swapRate = new Big(amountOut.toString()).div(amountIn.toString());

  for (const percent of LIST_REFERENCE_PERCENT) {
    const smallAmountIn = amountIn.mul(percent).div(100);
    const smallAmountOut = smallAmountIn.isZero()
      ? null
      : await getAmountOut(smallAmountIn);
    if (smallAmountOut?.gte(MIN_REFERENCE_AMOUNT_OUT)) {
      const smallRate = new Big(smallAmountOut.toString()).div(
        smallAmountIn.toString(),
      );
      const priceImpact = smallRate
        .minus(swapRate)
        .div(smallRate)
        .times(100)
        .toNumber();
      return Math.max(priceImpact, 0);
    }
  }
  return null;
};

export const checkPriceImpact = (
  exchangeName: string,
  priceImpact: number | null | undefined,
  maxPriceImpact?: number,
): Error | null => {
  if (!maxPriceImpact) {
    return null; // the user set no limit
  }
  if (typeof priceImpact !== "number" || !Number.isFinite(priceImpact)) {
    return Error(
      `${exchangeName} trade error, can not calculate price impact, max is ${maxPriceImpact}%`,
    );
  }
  if (priceImpact > maxPriceImpact) {
    return Error(
      `${exchangeName} trade error, price impact is too high, max is ${maxPriceImpact}%, current is ${priceImpact.toFixed(2)}%`,
    );
  }
  return null;
};
