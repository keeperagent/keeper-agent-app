// a price impact that is not known is as bad as one that is too high: the swap must not run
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
