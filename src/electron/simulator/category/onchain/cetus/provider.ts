import _ from "lodash";
import { CetusClmmSDK, Pool } from "@cetusprotocol/sui-clmm-sdk";
import { createSuiProvider } from "@/electron/simulator/category/onchain/limitedProvider";
import { isSameCoin } from "@/electron/simulator/category/onchain/sui";

type ListNodeEndpoint = {
  listEndpoint: string[];
  currentIndex: number;
};

export class CetusProvider {
  private mapListNodeEndpoint: { [key: string]: ListNodeEndpoint } = {};

  // generate uniq key from @listNodeEndpoint
  getListProviderKey = (listNodeEndpoint: string[]): string => {
    return _.sortBy(listNodeEndpoint).join("-");
  };

  getNextClient = (
    listNodeEndpoint: string[],
  ): [CetusClmmSDK | null, string | null, Error | null] => {
    if (listNodeEndpoint?.length === 0) {
      return [null, null, Error("node endpoint is empty")];
    }

    const key = this.getListProviderKey(listNodeEndpoint);
    if (!this.mapListNodeEndpoint[key]) {
      this.mapListNodeEndpoint[key] = {
        listEndpoint: listNodeEndpoint,
        currentIndex: 0,
      };
    }

    const { listEndpoint, currentIndex } = this.mapListNodeEndpoint[key];
    const nextKeyIndex = (currentIndex + 1) % listEndpoint.length;
    const endpoint = listEndpoint[nextKeyIndex];
    if (!endpoint) {
      return [null, endpoint, Error("missing Node endpoint")];
    }

    this.mapListNodeEndpoint[key].currentIndex = nextKeyIndex;
    const client = this.getClient(endpoint);
    return [client, endpoint, null];
  };

  private getClient = (nodeEndpoint: string): CetusClmmSDK =>
    CetusClmmSDK.createSDK({
      env: "mainnet",
      full_rpc_url: nodeEndpoint,
      sui_grpc_client: createSuiProvider(nodeEndpoint),
    });

  getPool = async (
    client: CetusClmmSDK,
    inputTokenAddress: string,
    outputTokenAddress: string,
    poolAddress: string,
  ): Promise<[Pool | null, Error | null]> => {
    try {
      const pool = await client.Pool.getPool(poolAddress);
      const { coin_type_a: coinA, coin_type_b: coinB } = pool;
      const isMatch =
        (isSameCoin(inputTokenAddress, coinA) &&
          isSameCoin(outputTokenAddress, coinB)) ||
        (isSameCoin(inputTokenAddress, coinB) &&
          isSameCoin(outputTokenAddress, coinA));
      if (!isMatch) {
        return [null, Error("pool address and token address does not match")];
      }

      return [pool, null];
    } catch (err: any) {
      return [null, err];
    }
  };
}
