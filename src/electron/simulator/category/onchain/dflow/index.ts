import _ from "lodash";
import AsyncLock from "async-lock";
import { getSolanaProvider } from "@/electron/inject";
import { preferenceService } from "@/electron/service/preference";
import { SwapOnDflow } from "./swapOnDflow";

export class SwapOnDflowManager {
  private mapSwapOnDflow: { [key: string]: SwapOnDflow };
  private lock: AsyncLock;
  private lockKey: string;

  constructor() {
    this.mapSwapOnDflow = {};
    this.lock = new AsyncLock();
    this.lockKey = "SwapOnDflowManager";
  }

  getSwapOnDflow = async (listNodeEndpoint: string[]): Promise<SwapOnDflow> => {
    return await this.lock.acquire(this.lockKey, async () => {
      const key = this.getKey(listNodeEndpoint);
      if (this.mapSwapOnDflow[key]) {
        return this.mapSwapOnDflow[key];
      }

      const [preference] = await preferenceService.getOnePreference();
      const listDflowApiKey = preference?.dflowApiKeys || [];

      const solanaProvider = getSolanaProvider();
      this.mapSwapOnDflow[key] = new SwapOnDflow(
        listNodeEndpoint,
        listDflowApiKey,
        solanaProvider,
      );
      return this.mapSwapOnDflow[key];
    });
  };

  private getKey = (listNodeEndpoint: string[]): string => {
    return _.sortBy(listNodeEndpoint).join("-");
  };
}
