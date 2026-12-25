// Turns the recorded steps into steps that also work on the next run.
// Some steps are not always needed (cookie banner, Connect, Approve), so this
// adds a check before them and skips them when the button is not there.
import {
  RecordedActionKind,
  skipWhenNot,
  type RecordedAction,
} from "./recordedNode";
import type { SkipCondition } from "../graph/schema";
import { PopupKind, WALLET_POPUP_RULES } from "./walletPopupRules";

export type StepEffect = {
  ok: boolean;
  error?: "OVERLAY" | "NOT_FOUND" | "TIMEOUT";
  newTab?: { tabIndex: number };
  // the target was disabled and became enabled
  waitedForEnabled?: boolean;
};

export type RecordedStep = { action: RecordedAction; effect: StepEffect };

export type PlannedAction = {
  action: RecordedAction;
  skipWhen?: SkipCondition;
  optional?: boolean;
};

// the button of a cookie banner or notice. The whole name must match: "Close
// position" is a real step
const DISMISS_WORDS =
  /^(accept|accept all|accept cookies|accept all cookies|agree|i agree|got it|dismiss|close|ok|i understand)$/i;
const CONNECT_WORDS = /^(connect|connect wallet|sign in|log in)$/i;
const APPROVE_WORDS = /^approve\b/i;

// CHECK_ELEMENT_EXIST into VARIABLE, then the action skipped when it is "FALSE"
const checkThen = (
  selector: string,
  label: string,
  variable: string,
  then: RecordedAction,
): PlannedAction[] => [
  { action: { kind: RecordedActionKind.CHECK, selector, label, variable } },
  { action: then, skipWhen: skipWhenNot(variable), optional: true },
];

const CONNECT_NODE_TYPES = Object.values(WALLET_POPUP_RULES).map(
  (walletRules) => walletRules.nodeTypes[PopupKind.CONNECT],
);

// Finds where the connect flow ends, so all of it can be skipped when the
// wallet is already connected:
// Click Connect → Click MetaMask → Connect popup (returns its index)
// Returns -1 when there is no connect popup, or when something other than a
// click comes before it (typing an amount is not part of connecting)
const findConnectPopup = (
  history: RecordedStep[],
  connectIndex: number,
): number => {
  const popupIndex = history.findIndex(
    ({ action, effect }, index) =>
      index > connectIndex &&
      effect.ok &&
      action.kind === RecordedActionKind.WALLET &&
      CONNECT_NODE_TYPES.includes(action.nodeType),
  );
  const hasOnlyClicks = history
    .slice(connectIndex + 1, Math.max(popupIndex, 0))
    .every(
      ({ action, effect }) =>
        !effect.ok ||
        (action.kind === RecordedActionKind.CLICK && !effect.newTab),
    );
  return hasOnlyClicks ? popupIndex : -1;
};

// Adds a check before each step that is not always needed:
//   recorded: Click Approve → Click Swap
//   returned: Check Approve is there → Click Approve (or skip) → Click Swap
export const addSkipChecks = (history: RecordedStep[]): PlannedAction[] => {
  const planned: PlannedAction[] = [];
  let connectSeen = false;
  let connectPopupIndex = -1;
  history.forEach((step, index) => {
    const { action, effect } = step;
    if (!effect.ok) {
      return;
    }
    // already connected: the whole connect flow is skipped, not only its button
    if (index <= connectPopupIndex) {
      planned.push({
        action,
        skipWhen: skipWhenNot("NEED_CONNECT"),
        optional: true,
      });
      return;
    }
    // the wallet popup opened by an optional click is optional with it
    if (action.kind === RecordedActionKind.WALLET) {
      const previous = planned[planned.length - 1];
      planned.push(
        previous?.optional && previous.action.kind === RecordedActionKind.CLICK
          ? { action, skipWhen: previous.skipWhen, optional: true }
          : { action },
      );
      return;
    }
    if (
      action.kind === RecordedActionKind.CLICK &&
      CONNECT_WORDS.test(action.label.trim()) &&
      !connectSeen
    ) {
      connectSeen = true;
      connectPopupIndex = findConnectPopup(history, index);
      planned.push(
        ...checkThen(action.selector, action.label, "NEED_CONNECT", action),
      );
    } else if (
      action.kind === RecordedActionKind.CLICK &&
      APPROVE_WORDS.test(action.label.trim())
    ) {
      planned.push(
        ...checkThen(action.selector, action.label, "NEED_APPROVE", action),
      );
    } else if (
      action.kind === RecordedActionKind.CLICK &&
      DISMISS_WORDS.test(action.label.trim())
    ) {
      planned.push(
        ...checkThen(action.selector, action.label, "HAS_OVERLAY", action),
      );
    } else if (
      action.kind === RecordedActionKind.CLICK &&
      effect.waitedForEnabled
    ) {
      // wait for the enabled button, then click
      planned.push({
        action: {
          kind: RecordedActionKind.CHECK,
          selector: action.selector,
          label: `${action.label} ready`,
          variable: "IS_READY",
        },
      });
      planned.push({ action });
    } else {
      planned.push({ action });
    }
    if (effect.newTab) {
      planned.push({
        action: {
          kind: RecordedActionKind.SELECT_TAB,
          tabIndex: effect.newTab.tabIndex,
        },
      });
    }
  });
  return planned;
};
