import { logEveryWhere } from "@/electron/service/util";
import {
  IDexscreenerPool,
  findPoolPrice,
} from "@/electron/simulator/category/pricing/dexscreener";
import { getListDexscreenerPool } from "../limit/dexscreenerApi";
import { saveLogoLink } from "../tokenLogo";

const PRICE_LIFETIME = 60 * 1000;
const REQUEST_TIMEOUT = 10000;

type IPrice = { usdPrice: number | null; time: number };
const mapPrice = new Map<string, IPrice>();

const getPriceKey = (chainKey: string, address: string): string =>
  `${chainKey}:${address}`;

// when Dexscreener does not answer, the last known price stays
const loadPrice = async (chainKey: string, address: string) => {
  try {
    const listPool: IDexscreenerPool[] = await getListDexscreenerPool(
      chainKey,
      address,
      REQUEST_TIMEOUT,
    );
    const poolPrice = findPoolPrice(listPool, address, chainKey);
    mapPrice.set(getPriceKey(chainKey, address), {
      usdPrice: poolPrice?.price || null,
      time: new Date().getTime(),
    });
    saveLogoLink(chainKey, address, listPool);
  } catch (err: any) {
    logEveryWhere({ message: `loadPrice() error: ${err?.message}` });
  }
};

export const loadTokenPrice = async (
  chainKey: string,
  listAddress: string[],
): Promise<void> => {
  const oldestTime = new Date().getTime() - PRICE_LIFETIME;
  const listOldAddress = listAddress.filter((address) => {
    const price = mapPrice.get(getPriceKey(chainKey, address));
    return !price || price.time < oldestTime;
  });
  await Promise.all(
    listOldAddress.map((address) => loadPrice(chainKey, address)),
  );
};

// null: this token has no price
export const getSavedPrice = (
  chainKey: string,
  address: string,
): number | null =>
  mapPrice.get(getPriceKey(chainKey, address))?.usdPrice || null;
