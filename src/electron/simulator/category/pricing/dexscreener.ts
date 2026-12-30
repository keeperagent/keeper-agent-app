import _ from "lodash";
import type { AxiosProxyConfig } from "axios";
import { CUSTOM_CHAIN_ID } from "@/electron/constant";
import { getListDexscreenerPool } from "@/electron/service/limit/dexscreenerApi";
import { TimeoutCache } from "@/electron/service/timeoutCache";
import { logEveryWhere } from "@/electron/service/util";
import { IPriceAndMarketcap } from "./index";

const mapChainIdToName: { [key: number]: string } = {
  1: "ethereum",
  56: "bsc",
  42161: "arbitrum",
  137: "polygon",
  43114: "avalanche",
  8453: "base",
  10: "optimism",
  324: "zksync",
  59144: "linea",
  204: "opbnb",
  146: "sonic",
  130: "unichain",
  80094: "berachain",
  143: "monad",
  999: "hyperevm",
  4663: "robinhood",
  [CUSTOM_CHAIN_ID.SOLANA]: "solana",
  [CUSTOM_CHAIN_ID.SUI]: "sui",
  [CUSTOM_CHAIN_ID.APTOS]: "aptos",
  [CUSTOM_CHAIN_ID.TON]: "ton",
};

export type IDexscreenerPool = {
  chainId: string;
  priceUsd?: string; // price of the first token
  priceNative?: string; // the same price, counted in the second token
  marketCap?: number; // of the first token
  liquidity?: { usd?: number };
  baseToken?: { address?: string }; // first token
  quoteToken?: { address?: string }; // second token
  info?: { imageUrl?: string }; // about the first token
};

type IPoolPrice = { price: number; marketcap: number; liquidity: number };

const MIN_POOL_TO_FILTER = 5;
const MAX_PRICE_GAP = 0.2; // 20%

const filterOutNoiseData = (listPrice: IPoolPrice[]): IPoolPrice[] => {
  if (listPrice.length < MIN_POOL_TO_FILTER) {
    return listPrice;
  }
  const listSorted = _.sortBy(listPrice, "price");
  const middlePrice = listSorted[Math.floor(listSorted.length / 2)].price;
  return listPrice.filter(
    ({ price }) => Math.abs(price - middlePrice) <= middlePrice * MAX_PRICE_GAP,
  );
};

export const findPoolPrice = (
  listPool: IDexscreenerPool[],
  tokenAddress: string,
  chainName: string,
): IPoolPrice | null => {
  const isToken = (token?: { address?: string }) =>
    token?.address?.toLowerCase() === tokenAddress.toLowerCase();
  const listChainPool = listPool.filter((pool) => pool.chainId === chainName);

  const listFirst = listChainPool
    .filter((pool) => isToken(pool.baseToken))
    .map((pool) => ({
      price: Number(pool.priceUsd) || 0,
      marketcap: Number(pool.marketCap) || 0,
      liquidity: pool.liquidity?.usd || 0,
    }));
  const listSecond = listChainPool
    .filter((pool) => isToken(pool.quoteToken) && Number(pool.priceNative) > 0)
    .map((pool) => ({
      price: (Number(pool.priceUsd) || 0) / Number(pool.priceNative),
      marketcap: 0,
      liquidity: pool.liquidity?.usd || 0,
    }));

  const listPrice = (listFirst.length > 0 ? listFirst : listSecond).filter(
    ({ price }) => price > 0,
  );
  return _.maxBy(filterOutNoiseData(listPrice), "liquidity") || null;
};

export class Dexsceener {
  private timeoutCache: TimeoutCache<IPriceAndMarketcap>;

  constructor(cacheTimeMilisecond: number) {
    this.timeoutCache = new TimeoutCache(cacheTimeMilisecond);
  }

  async getTokenPrice(
    tokenAddress: string,
    chainId: number,
    timeout: number,
    proxy?: AxiosProxyConfig,
  ): Promise<[number | null, Error | null]> {
    try {
      const chainName = mapChainIdToName[chainId];
      if (!chainName) {
        return [
          null,
          new Error(`Dexscreener does not support chain ${chainId}`),
        ];
      }

      const cacheKey = `price_dexscreener_${chainId}_${tokenAddress}`;
      const cachedPrice = this.timeoutCache.get(cacheKey);
      if (cachedPrice !== null) {
        return [cachedPrice.price, null];
      }

      const listPool: IDexscreenerPool[] = await getListDexscreenerPool(
        chainName,
        tokenAddress,
        timeout,
        proxy,
      );

      const tokenPrice = findPoolPrice(
        listPool,
        tokenAddress,
        chainName,
      )?.price;
      if (!tokenPrice) {
        return [null, null];
      }

      this.timeoutCache.set(cacheKey, { price: tokenPrice, marketcap: null });
      return [tokenPrice, null];
    } catch (err: any) {
      logEveryWhere({
        message: `Dexscreener getTokenPrice() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  getMarketcap = async (
    tokenAddress: string,
    chainId: number,
    timeout: number,
    proxy?: AxiosProxyConfig,
  ): Promise<[IPriceAndMarketcap | null, Error | null]> => {
    try {
      const chainName = mapChainIdToName[chainId];
      if (!chainName) {
        return [
          null,
          new Error(`Dexscreener does not support chain ${chainId}`),
        ];
      }

      const cacheKey = `marketcap_dexscreener_${chainId}_${tokenAddress}`;
      const cachedMarketcap = this.timeoutCache.get(cacheKey);
      if (cachedMarketcap !== null) {
        return [cachedMarketcap, null];
      }

      const listPool: IDexscreenerPool[] = await getListDexscreenerPool(
        chainName,
        tokenAddress,
        timeout,
        proxy,
      );

      const poolPrice = findPoolPrice(listPool, tokenAddress, chainName);
      if (!poolPrice?.marketcap) {
        return [null, null];
      }

      const price: IPriceAndMarketcap = {
        marketcap: poolPrice.marketcap,
        price: poolPrice.price,
      };
      this.timeoutCache.set(cacheKey, price);
      return [price, null];
    } catch (err: any) {
      logEveryWhere({
        message: `Dexscreener getMarketcap() error: ${err?.message}`,
      });
      return [null, err];
    }
  };
}
