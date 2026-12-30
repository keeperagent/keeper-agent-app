import axios, { AxiosProxyConfig } from "axios";
import { TimeoutCache } from "@/electron/service/timeoutCache";
import { IPriceAndMarketcap } from "./index";

const mapRunning = new Map<string, Promise<IPriceAndMarketcap>>();

export class Coingecko {
  private endpoint: string;
  private timeoutCache: TimeoutCache<IPriceAndMarketcap>;

  constructor(endpoint: string, cacheTimeMilisecond: number) {
    this.endpoint = endpoint;
    this.timeoutCache = new TimeoutCache(cacheTimeMilisecond);
  }

  // null: Coingecko does not know this coin
  getTokenPrice = async (
    coingeckoId: string,
    timeout: number,
    proxy?: AxiosProxyConfig,
  ): Promise<[number | null, Error | null]> => {
    try {
      const coin = await this.getCoin(coingeckoId, timeout, proxy);
      return [coin.price, null];
    } catch (err: any) {
      return [null, err];
    }
  };

  getMarketcap = async (
    coingeckoId: string,
    timeout: number,
    proxy?: AxiosProxyConfig,
  ): Promise<[IPriceAndMarketcap | null, Error | null]> => {
    try {
      const coin = await this.getCoin(coingeckoId, timeout, proxy);
      return [coin.marketcap ? coin : null, null];
    } catch (err: any) {
      return [null, err];
    }
  };

  private getCoin = async (
    coingeckoId: string,
    timeout: number,
    proxy?: AxiosProxyConfig,
  ): Promise<IPriceAndMarketcap> => {
    const cachedCoin = this.timeoutCache.get(coingeckoId);
    if (cachedCoin) {
      return cachedCoin;
    }

    const coin = await this.loadCoin(coingeckoId, timeout, proxy);
    if (coin.price) {
      this.timeoutCache.set(coingeckoId, coin);
    }
    return coin;
  };

  // many profiles can ask for the same coin at once, only one request is sent
  private loadCoin = (
    coingeckoId: string,
    timeout: number,
    proxy?: AxiosProxyConfig,
  ): Promise<IPriceAndMarketcap> => {
    if (proxy) {
      return this.sendRequest(coingeckoId, timeout, proxy);
    }

    let running = mapRunning.get(coingeckoId);
    if (!running) {
      running = this.sendRequest(coingeckoId, timeout).finally(() =>
        mapRunning.delete(coingeckoId),
      );
      mapRunning.set(coingeckoId, running);
    }
    return running;
  };

  private sendRequest = async (
    coingeckoId: string,
    timeout: number,
    proxy?: AxiosProxyConfig,
  ): Promise<IPriceAndMarketcap> => {
    const url = `${this.endpoint}/coins/markets?ids=${coingeckoId}&vs_currency=usd`;
    const response = await axios.get(url, { timeout, proxy });
    const coin = response?.data?.[0];
    return {
      price: coin?.current_price || null,
      marketcap: coin?.market_cap || null,
    };
  };
}
