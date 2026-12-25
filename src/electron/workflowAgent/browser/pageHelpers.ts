import type { Page } from "playwright-core";
import type { StepEffect } from "./skipChecks";
import type { SnapshotNode } from "./snapshotPruner";

const SETTLE_MAX_MS = 4000;
const SETTLE_QUIET_MS = 500;
const POLL_INTERVAL_MS = 250;

const ACTION_WAIT_REASON =
  /not stable|not visible|not enabled|intercepts pointer events|not attached|outside of the viewport|scrolling into view|waiting for element/i;

export const getWaitReason = (message: string): string => {
  const reasons = message
    .split("\n")
    .map((line) => line.replace(/^\s*-\s*/, "").trim())
    .filter((line) => line && ACTION_WAIT_REASON.test(line));
  const last = reasons[reasons.length - 1] || "";
  return last.length > 160 ? `${last.slice(0, 160)}…` : last;
};

export const classifyError = (message: string): StepEffect["error"] => {
  if (/intercepts pointer events/i.test(message)) {
    return "OVERLAY";
  }
  if (/timeout/i.test(message)) {
    return "TIMEOUT";
  }
  return "NOT_FOUND";
};

export const findNodeByRef = (
  nodes: SnapshotNode[],
  ref: string,
): SnapshotNode | null => {
  for (const node of nodes) {
    if (node.attrs.includes(`ref=${ref}`)) {
      return node;
    }
    const child = findNodeByRef(node.children, ref);
    if (child) {
      return child;
    }
  }
  return null;
};

// checks again and again until it is true; false when the time is over
export const waitUntil = async (
  check: () => boolean | Promise<boolean>,
  maxMs: number,
): Promise<boolean> => {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    const isDone = await check();
    if (isDone) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  return false;
};

// wait for load, then for 500 ms without DOM changes (max 4 s); never
// "networkidle": wallet dApps keep websockets open
export const settlePage = async (
  page: Page,
  maxMs: number = SETTLE_MAX_MS,
): Promise<void> => {
  try {
    await page.waitForLoadState("load", { timeout: maxMs });
    await page.evaluate(
      ({ quietMs, maxMs }) =>
        new Promise<void>((resolve) => {
          let observer: MutationObserver | null = null;
          let hardStop: ReturnType<typeof setTimeout> | null = null;

          const done = () => {
            observer?.disconnect();
            if (hardStop) {
              clearTimeout(hardStop);
            }
            resolve();
          };

          let timer = setTimeout(done, quietMs);
          observer = new MutationObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(done, quietMs);
          });
          hardStop = setTimeout(done, maxMs);
          observer.observe(document, {
            subtree: true,
            childList: true,
            attributes: true,
            characterData: true,
          });
        }),
      { quietMs: SETTLE_QUIET_MS, maxMs },
    );
  } catch {}
};
