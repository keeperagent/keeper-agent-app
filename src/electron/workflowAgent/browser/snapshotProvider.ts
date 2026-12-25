// Page snapshot with refs. `_snapshotForAI` is internal Playwright API
import type { Locator, Page } from "playwright-core";

const SNAPSHOT_TIMEOUT_MS = 10000;

export const aiSnapshotProvider = {
  snapshot: async (page: Page): Promise<string> => {
    const snapshotForAI = (page as any)._snapshotForAI;
    if (typeof snapshotForAI !== "function") {
      throw new Error(
        "page._snapshotForAI is missing: playwright-core changed",
      );
    }
    const result = await snapshotForAI.call(page, {
      timeout: SNAPSHOT_TIMEOUT_MS,
    });
    return typeof result === "string" ? result : String(result?.full || "");
  },
  locatorForRef: (page: Page, ref: string): Locator =>
    page.locator(`aria-ref=${ref}`),
};
