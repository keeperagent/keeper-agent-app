import { BigNumber, ethers } from "ethers";

// null when the pool can not swap this amount
export type IGetAmountOut = (amountIn: BigNumber) => Promise<BigNumber | null>;

type IQuotePoolKey = Record<string, string | number>;

type IQuoteInput = {
  provider: ethers.providers.JsonRpcProvider;
  quoterAddress: string;
  amountIn: BigNumber;
};

const V3_QUOTER_ABI = [
  "function quoteExactInput(bytes path, uint256 amountIn) returns (uint256 amountOut)",
];

export const UNISWAP_V4_POOL_KEY =
  "address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks";
export const PANCAKESWAP_INFINITY_POOL_KEY =
  "address currency0, address currency1, address hooks, address poolManager, uint24 fee, bytes32 parameters";

const readQuote = async (
  getQuote: () => Promise<BigNumber>,
): Promise<BigNumber | null> => {
  try {
    return await getQuote();
  } catch (err: any) {
    if (err?.code === ethers.utils.Logger.errors.CALL_EXCEPTION) {
      return null;
    }
    throw err;
  }
};

export const quoteV3Pool = async ({
  provider,
  quoterAddress,
  amountIn,
  tokenIn,
  tokenOut,
  fee,
}: IQuoteInput & {
  tokenIn: string;
  tokenOut: string;
  fee: number;
}): Promise<BigNumber | null> => {
  const quoter = new ethers.Contract(quoterAddress, V3_QUOTER_ABI, provider);
  const path = ethers.utils.solidityPack(
    ["address", "uint24", "address"],
    [tokenIn, fee, tokenOut],
  );
  return readQuote(() => quoter.callStatic.quoteExactInput(path, amountIn));
};

export const quotePoolKey = async ({
  provider,
  quoterAddress,
  amountIn,
  poolKeyFields,
  poolKey,
  isZeroForOne,
}: IQuoteInput & {
  poolKeyFields: string;
  poolKey: IQuotePoolKey;
  isZeroForOne: boolean; // the user sells currency0
}): Promise<BigNumber | null> => {
  const quoter = new ethers.Contract(
    quoterAddress,
    [
      `function quoteExactInputSingle(((${poolKeyFields}) poolKey, bool zeroForOne, uint128 exactAmount, bytes hookData) params) returns (uint256 amountOut, uint256 gasEstimate)`,
    ],
    provider,
  );
  return readQuote(async () => {
    const { amountOut } = await quoter.callStatic.quoteExactInputSingle({
      poolKey,
      zeroForOne: isZeroForOne,
      exactAmount: amountIn,
      hookData: "0x",
    });
    return amountOut;
  });
};
