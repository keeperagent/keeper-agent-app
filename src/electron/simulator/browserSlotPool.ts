import {
  getAppLimits,
  onAppLimitsChanged,
} from "@/electron/service/limit/appLimits";
import { ISlot, SlotPool } from "@/electron/service/limit/slotPool";
import { logEveryWhere } from "@/electron/service/util";

/**
 * Limits how many browsers are open at the same time ("Max browsers"). It does not open them:
 * ThreadManager takes a slot here first, then opens the browser.
 * - workflows: wait when all slots are taken
 * - opened by hand on the campaign page: counted, but never wait
 * The recording browser of the Workflow Agent is not counted
 */
class BrowserSlotPool extends SlotPool {
  // browsers that only wait for the next step of a pipeline: slot -> how to close it
  private mapIdle: Map<ISlot, () => Promise<void>> = new Map();
  private closingCount = 0;

  constructor() {
    super(() => getAppLimits().maxBrowsers);
    this.onChange(this.closeIdleBrowsers);
    onAppLimitsChanged(this.refresh);
  }

  // the browser may be closed as soon as a profile waits for a slot
  keepIdle = (slot: ISlot, close: () => Promise<void>) => {
    this.mapIdle.set(slot, close);
    this.closeIdleBrowsers();
  };

  takeBack = (slot: ISlot) => {
    this.mapIdle.delete(slot);
  };

  private closeIdleBrowsers = () => {
    while (this.countWaiting() > this.closingCount && this.mapIdle.size > 0) {
      const [slot, close] = [...this.mapIdle.entries()][0];
      this.mapIdle.delete(slot);
      this.closingCount += 1;
      close()
        .catch((err: any) => {
          logEveryWhere({
            message: `closeIdleBrowsers() error: ${err?.message}`,
          });
        })
        .finally(() => {
          this.closingCount -= 1;
          this.closeIdleBrowsers();
        });
    }
  };
}

export const browserSlotPool = new BrowserSlotPool();
