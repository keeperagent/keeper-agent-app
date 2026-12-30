import { Coingecko } from "./coingecko";
import { Dexsceener } from "./dexscreener";
import { AxiosProxyConfig } from "axios";
import { IGetTokenPriceNodeConfig } from "@/electron/type";
import { PRICE_DATA_SOURCE } from "@/electron/constant";

export type IPriceAndMarketcap = {
  price: number | null;
  marketcap: number | null;
};

/**
 * How the app gets token prices and marketcaps, and how long each part keeps them.
 * Only "Check marketcap" uses getMarketcap(), all others use the price:
 *
 *  WORKFLOW            WORKFLOW                AGENT        TRADE       BALANCE
 *  "Get token price"   "Check price" /         price tool   HISTORY     panel
 *  5 s                 "Check marketcap"       5 s          15 s        60 s
 *        │             no cache                  │            │           │
 *        │                 ├─→ history → chart   │            │           │
 *        └─────────────────┴────────┬────────────┴────────────┘           │
 *                                Pricing                                  │
 *                        ┌──────────┴──────────┐                          │
 *                    CoinGecko            Dexscreenesr ←───────────────────┘
 *                  (coins, by id)     (tokens, 30 pools, wrong pools removed)
 */
export class Pricing {
  private coingecko: Coingecko;
  private dexscreener: Dexsceener;

  constructor(cacheTimeMilisecond: number) {
    this.coingecko = new Coingecko(
      "https://api.coingecko.com/api/v3",
      cacheTimeMilisecond,
    );
    this.dexscreener = new Dexsceener(cacheTimeMilisecond);
  }

  getTokenPrice = async (
    config: IGetTokenPriceNodeConfig,
    proxy?: AxiosProxyConfig,
  ): Promise<[number | null, Error | null]> => {
    let price;
    let err;

    if (config?.dataSource === PRICE_DATA_SOURCE.COINGECKO) {
      [price, err] = await this.coingecko.getTokenPrice(
        config?.coingeckoId!,
        config?.timeout! * 1000,
        proxy,
      );
    } else {
      [price, err] = await this.dexscreener.getTokenPrice(
        config?.tokenAddress!,
        config?.chainId!,
        config?.timeout! * 1000,
        proxy,
      );
    }

    return [price, err];
  };

  getMarketcap = async (
    config: IGetTokenPriceNodeConfig,
    proxy?: AxiosProxyConfig,
  ): Promise<[IPriceAndMarketcap | null, Error | null]> => {
    let item: IPriceAndMarketcap | null = null;
    let err;

    if (config?.dataSource === PRICE_DATA_SOURCE.COINGECKO) {
      [item, err] = await this.coingecko.getMarketcap(
        config?.coingeckoId!,
        config?.timeout! * 1000,
        proxy,
      );
    } else {
      [item, err] = await this.dexscreener.getMarketcap(
        config?.tokenAddress!,
        config?.chainId!,
        config?.timeout! * 1000,
        proxy,
      );
    }

    return [item, err];
  };
}

// one cache for all runs, agents and swaps. A price is at most 5 seconds old
export const sharedPricing = new Pricing(5000);
