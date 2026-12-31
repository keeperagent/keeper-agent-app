import { ethers } from "ethers";
import {
  Currency,
  CurrencyAmount,
  ERC20Token,
  Pair,
  computePairAddress,
  FACTORY_ADDRESS_MAP,
  ChainId,
  Native,
} from "@pancakeswap/sdk";
import { FACTORY_ADDRESSES, Pool } from "@pancakeswap/v3-sdk";
import {
  PoolType as SmartRouterPoolType,
  InfinityClPool as SmartRouterInfinityClPool,
  InfinityBinPool as SmartRouterInfinityBinPool,
} from "@pancakeswap/smart-router";
import {
  INFI_CL_POOL_MANAGER_ADDRESSES,
  INFI_BIN_POOL_MANAGER_ADDRESSES,
  decodeCLPoolParameters,
  decodeBinPoolParameters,
} from "@pancakeswap/infinity-sdk";
import { UNI_V2_PAIR_ABI } from "@/electron/simulator/category/onchain/abi/uniV2Pool";
import { UNIV3_POOL_ABI } from "@/electron/simulator/category/onchain/abi/uniV3Pool";
import { POOL_TYPE } from "@/electron/constant";
import { TimeoutCache } from "@/electron/service/timeoutCache";
import { logEveryWhere } from "@/electron/service/util";

const NATIVE_TOKEN_ADDRESS = ethers.constants.AddressZero;
const V3_FACTORY_ABI = [
  "function getPool(address tokenA, address tokenB, uint24 fee) view returns (address)",
];
const POOL_KEY_ABI =
  "function poolIdToPoolKey(bytes32 id) view returns (address currency0, address currency1, address hooks, address poolManager, uint24 fee, bytes32 parameters)";

type IInfinityPoolKey = {
  currency0: string;
  currency1: string;
  hooks: string;
  poolManager: string;
  fee: number;
  parameters: string;
};

export type IInfinityPool<TPool> = {
  pool: TPool;
  poolKey: IInfinityPoolKey; // for the quote contract
};

export class PoolProvider {
  chainId: number;
  private poolTypeCache: TimeoutCache<string>;

  constructor(_chainId: number) {
    this.chainId = _chainId;
    this.poolTypeCache = new TimeoutCache(5 * 60 * 60 * 1000); // 5 hours
  }

  getPancakeV3Pool = async (
    tokenA: ERC20Token,
    tokenB: ERC20Token,
    poolAddress: string,
    provider: ethers.providers.JsonRpcProvider,
  ): Promise<[Pool | null, Error | null]> => {
    const poolContract = new ethers.Contract(
      poolAddress,
      UNIV3_POOL_ABI,
      provider,
    );

    const factoryContract = new ethers.Contract(
      FACTORY_ADDRESSES[this.chainId as keyof typeof FACTORY_ADDRESSES],
      V3_FACTORY_ABI,
      provider,
    );
    const fee = Number(await poolContract.fee());
    const [realPoolAddress, liquidity, slot0] = await Promise.all([
      factoryContract.getPool(tokenA.address, tokenB.address, fee),
      poolContract.liquidity(),
      poolContract.slot0(),
    ]);

    // the router finds the pool by tokens and fee, so a pool of another DEX would be replaced silently
    if (realPoolAddress.toLowerCase() !== poolAddress.toLowerCase()) {
      return [
        null,
        Error("this is not the PancakeSwap V3 pool of these two tokens"),
      ];
    }

    const pool = new Pool(
      tokenA,
      tokenB,
      fee,
      slot0[0].toString(),
      liquidity.toString(),
      Number(slot0[1]),
    );
    return [pool, null];
  };

  getPancakeV2Pool = async (
    tokenA: ERC20Token,
    tokenB: ERC20Token,
    poolAddress: string,
    provider: ethers.providers.JsonRpcProvider,
  ): Promise<[Pair | null, Error | null]> => {
    const computedPoolAddress = computePairAddress({
      factoryAddress: FACTORY_ADDRESS_MAP[this.chainId as ChainId],
      tokenA,
      tokenB,
    });
    if (poolAddress?.toLowerCase() !== computedPoolAddress?.toLowerCase()) {
      return [null, Error("pool address and token address does not match")];
    }
    const contract = new ethers.Contract(
      poolAddress,
      UNI_V2_PAIR_ABI,
      provider,
    );
    const { reserve0, reserve1 } = await contract.getReserves();
    const [token0, token1] = tokenA.sortsBefore(tokenB)
      ? [tokenA, tokenB]
      : [tokenB, tokenA];
    const pool = new Pair(
      CurrencyAmount.fromRawAmount(token0, reserve0),
      CurrencyAmount.fromRawAmount(token1, reserve1),
    );
    return [pool, null];
  };

  getPoolType = async (
    poolAddress: string,
    provider: ethers.providers.JsonRpcProvider,
  ): Promise<[string | null, Error | null]> => {
    const cachedPoolType = this.poolTypeCache.get(poolAddress);
    if (cachedPoolType) {
      return [cachedPoolType, null];
    }

    try {
      const poolContract = new ethers.Contract(
        poolAddress,
        UNIV3_POOL_ABI,
        provider,
      );
      await poolContract.slot0();
      this.poolTypeCache.set(poolAddress, POOL_TYPE.PANCAKESWAP_V3_POOL);
      return [POOL_TYPE.PANCAKESWAP_V3_POOL, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getPoolType() PANCAKESWAP_V3_POOL error: ${err?.message}`,
      });
    }

    try {
      const poolContract = new ethers.Contract(
        poolAddress,
        UNI_V2_PAIR_ABI,
        provider,
      );
      await poolContract.getReserves();
      this.poolTypeCache.set(poolAddress, POOL_TYPE.PANCAKESWAP_V2_POOL);
      return [POOL_TYPE.PANCAKESWAP_V2_POOL, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getPoolType() PANCAKESWAP_V2_POOL error: ${err?.message}`,
      });
    }

    const chainId = this.chainId.toString();
    const clManagerAddress = (
      INFI_CL_POOL_MANAGER_ADDRESSES as Record<string, string>
    )[chainId];
    if (clManagerAddress) {
      try {
        const clManagerContract = new ethers.Contract(
          clManagerAddress,
          [
            "function getSlot0(bytes32 id) view returns (uint160 sqrtPriceX96, int24, uint24, uint24)",
          ],
          provider,
        );
        const { sqrtPriceX96 } = await clManagerContract.getSlot0(poolAddress);
        // the contract answers with zeros when it does not have the pool
        if (!sqrtPriceX96.isZero()) {
          this.poolTypeCache.set(
            poolAddress,
            POOL_TYPE.PANCAKESWAP_INFINITY_CL_POOL,
          );
          return [POOL_TYPE.PANCAKESWAP_INFINITY_CL_POOL, null];
        }
      } catch (err: any) {
        logEveryWhere({
          message: `getPoolType() PANCAKESWAP_INFINITY_CL_POOL error: ${err?.message}`,
        });
      }
    }

    const binManagerAddress = (
      INFI_BIN_POOL_MANAGER_ADDRESSES as Record<string, string>
    )[chainId];
    if (binManagerAddress) {
      try {
        const binManagerContract = new ethers.Contract(
          binManagerAddress,
          [
            "function getSlot0(bytes32 id) view returns (uint24 activeId, uint24, uint24)",
          ],
          provider,
        );
        const { activeId } = await binManagerContract.getSlot0(poolAddress);
        if (Number(activeId) !== 0) {
          this.poolTypeCache.set(
            poolAddress,
            POOL_TYPE.PANCAKESWAP_INFINITY_BIN_POOL,
          );
          return [POOL_TYPE.PANCAKESWAP_INFINITY_BIN_POOL, null];
        }
      } catch (err: any) {
        logEveryWhere({
          message: `getPoolType() PANCAKESWAP_INFINITY_BIN_POOL error: ${err?.message}`,
        });
      }
    }

    return [null, Error("pool is not a valid pancakeswap pool")];
  };

  /**
   * The 2 coins of the pool, or null when they are not the user's 2 tokens.
   * BNB is the zero address in the pool, the user's token for it is WBNB.
   * Example: a BNB/USDT pool with WBNB + CAKE -> null
   */
  private getInfinityCurrencies = (
    poolKey: IInfinityPoolKey,
    tokenA: ERC20Token,
    tokenB: ERC20Token,
  ): [Currency, Currency] | null => {
    const nativeToken = Native.onChain(this.chainId);
    const findCurrency = (address: string): Currency | undefined => {
      const isNative = address === NATIVE_TOKEN_ADDRESS;
      const tokenAddress = isNative ? nativeToken.wrapped.address : address;
      const token = [tokenA, tokenB].find(
        ({ address: userAddress }) =>
          userAddress.toLowerCase() === tokenAddress.toLowerCase(),
      );
      return token && isNative ? nativeToken : token;
    };

    const currency0 = findCurrency(poolKey.currency0);
    const currency1 = findCurrency(poolKey.currency1);
    return currency0 && currency1 ? [currency0, currency1] : null;
  };

  private getInfinityBasePool = (
    poolAddress: string,
    poolKey: IInfinityPoolKey,
    [currency0, currency1]: [Currency, Currency],
  ) => ({
    id: poolAddress as `0x${string}`,
    currency0,
    currency1,
    fee: Number(poolKey.fee),
    hooks: poolKey.hooks as `0x${string}`,
    // the last 2 bytes tell when the pool calls its hook
    hooksRegistrationBitmap: Number(
      ethers.utils.hexDataSlice(poolKey.parameters, 30),
    ),
    poolManager: poolKey.poolManager as `0x${string}`,
  });

  getInfinityClPool = async (
    poolAddress: string,
    tokenA: ERC20Token,
    tokenB: ERC20Token,
    provider: ethers.providers.JsonRpcProvider,
  ): Promise<
    [IInfinityPool<SmartRouterInfinityClPool> | null, Error | null]
  > => {
    try {
      const clManagerContract = new ethers.Contract(
        (INFI_CL_POOL_MANAGER_ADDRESSES as Record<number, string>)[
          this.chainId
        ],
        [
          "function getSlot0(bytes32 id) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)",
          "function getLiquidity(bytes32 id) view returns (uint128 liquidity)",
          POOL_KEY_ABI,
        ],
        provider,
      );
      const [slot0, liquidity, poolKey] = await Promise.all([
        clManagerContract.getSlot0(poolAddress),
        clManagerContract.getLiquidity(poolAddress),
        clManagerContract.poolIdToPoolKey(poolAddress),
      ]);
      const currencies = this.getInfinityCurrencies(poolKey, tokenA, tokenB);
      if (!currencies) {
        return [null, Error("pool address and token address does not match")];
      }

      const pool: SmartRouterInfinityClPool = {
        ...this.getInfinityBasePool(poolAddress, poolKey, currencies),
        type: SmartRouterPoolType.InfinityCL,
        tickSpacing: decodeCLPoolParameters(poolKey.parameters).tickSpacing,
        sqrtRatioX96: BigInt(slot0.sqrtPriceX96.toString()),
        liquidity: BigInt(liquidity.toString()),
        tick: Number(slot0.tick),
      };
      return [{ pool, poolKey }, null];
    } catch (err: any) {
      return [null, err];
    }
  };

  getInfinityBinPool = async (
    poolAddress: string,
    tokenA: ERC20Token,
    tokenB: ERC20Token,
    provider: ethers.providers.JsonRpcProvider,
  ): Promise<
    [IInfinityPool<SmartRouterInfinityBinPool> | null, Error | null]
  > => {
    try {
      const binManagerContract = new ethers.Contract(
        (INFI_BIN_POOL_MANAGER_ADDRESSES as Record<number, string>)[
          this.chainId
        ],
        [
          "function getSlot0(bytes32 id) view returns (uint24 activeId, uint24 protocolFee, uint24 lpFee)",
          POOL_KEY_ABI,
        ],
        provider,
      );
      const [slot0, poolKey] = await Promise.all([
        binManagerContract.getSlot0(poolAddress),
        binManagerContract.poolIdToPoolKey(poolAddress),
      ]);
      const currencies = this.getInfinityCurrencies(poolKey, tokenA, tokenB);
      if (!currencies) {
        return [null, Error("pool address and token address does not match")];
      }

      const pool: SmartRouterInfinityBinPool = {
        ...this.getInfinityBasePool(poolAddress, poolKey, currencies),
        type: SmartRouterPoolType.InfinityBIN,
        binStep: decodeBinPoolParameters(poolKey.parameters).binStep,
        activeId: Number(slot0.activeId),
      };
      return [{ pool, poolKey }, null];
    } catch (err: any) {
      return [null, err];
    }
  };
}
