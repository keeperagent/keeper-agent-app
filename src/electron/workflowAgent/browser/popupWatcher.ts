// Finds the wallet's popup window, checks which kind it is by fixed rules, then
// accepts it (connect, network) or rejects it (approve, confirm, sign).
// The model never sees the popup's text.
import _ from "lodash";
import type { BrowserContext, Page } from "playwright-core";
import {
  classifyWalletPopup,
  PopupKind,
  REJECT_BUTTONS,
  WALLET_POPUP_RULES,
  type PopupClassification,
  type PopupFacts,
} from "./walletPopupRules";
import type { WalletName } from "../catalog/types";
import { RecordedActionKind, type RecordedAction } from "./recordedNode";

const POPUP_LOAD_TIMEOUT_MS = 8000;
const CLICK_TIMEOUT_MS = 5000;

export type WalletTarget = { name: WalletName; extensionId: string };

export enum PopupResult {
  ACCEPTED = "ACCEPTED",
  REJECTED = "REJECTED",
  LEFT_OPEN = "LEFT_OPEN", // no button could be clicked
}

export type PopupOutcome = {
  classification: PopupClassification;
  result: PopupResult;
  // the wallet node to record, only when the popup was accepted or rejected
  action: RecordedAction | null;
};

const collectPopupFacts = (): PopupFacts => {
  const isVisible = (element: Element) => {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };

  const texts = (selector: string) =>
    [...document.querySelectorAll(selector)]
      .filter(isVisible)
      .map((element) =>
        ((element as HTMLElement).innerText || "").replace(/\s+/g, " ").trim(),
      )
      .filter((text) => text && text.length <= 60);

  return {
    buttons: texts("button,[role=button]"),
    headings: texts("h1,h2,h3,h4,[role=heading]"),
  };
};

export class PopupWatcher {
  constructor(
    private readonly context: BrowserContext,
    readonly wallet: WalletTarget,
  ) {}

  static isExtensionPage = (page: Page): boolean =>
    page.url().startsWith("chrome-extension://");

  private findPopup = (): Page | undefined => {
    const popupUrl = `chrome-extension://${this.wallet.extensionId}/notification.html`;
    return this.context.pages().find((page) => page.url().startsWith(popupUrl));
  };

  hasPopup = (): boolean => Boolean(this.findPopup());

  classify = async (page: Page): Promise<PopupClassification> => {
    await page
      .waitForLoadState("domcontentloaded", { timeout: POPUP_LOAD_TIMEOUT_MS })
      .catch(() => {});
    await page
      .locator("button")
      .first()
      .waitFor({ timeout: POPUP_LOAD_TIMEOUT_MS })
      .catch(() => {});
    const facts = await page
      .evaluate(collectPopupFacts)
      .catch(() => ({ buttons: [], headings: [] }));
    return classifyWalletPopup(this.wallet.name, facts);
  };

  private clickButton = async (
    page: Page,
    names: string[],
  ): Promise<boolean> => {
    for (const name of names) {
      const button = page.getByRole("button", { name, exact: true });
      const buttonCount = await button.count().catch(() => 0);
      if (buttonCount > 0) {
        try {
          await button.first().click({ timeout: CLICK_TIMEOUT_MS });
          return true;
        } catch {
          // the click closed the popup before Playwright could confirm it
          if (page.isClosed()) {
            return true;
          }
        }
      }
    }
    return false;
  };

  // Accepts or rejects the open popup, and returns the wallet node to record.
  // A rejected popup is recorded too: the workflow confirms it when it runs.
  // null when no popup is open
  handlePopup = async (): Promise<PopupOutcome | null> => {
    const page = this.findPopup();
    if (!page) {
      return null;
    }

    const classification = await this.classify(page);
    const label = WALLET_POPUP_RULES[this.wallet.name].label;
    let result = PopupResult.LEFT_OPEN;
    if (classification.shouldAccept && classification.acceptButton) {
      const isAccepted = await this.clickButton(page, [
        classification.acceptButton,
      ]);
      result = isAccepted ? PopupResult.ACCEPTED : PopupResult.LEFT_OPEN;
    } else if (classification.kind !== PopupKind.UNLOCK) {
      // the unlock screen has nothing to refuse; everything else is refused
      const isRejected = await this.clickButton(page, REJECT_BUTTONS);
      result = isRejected ? PopupResult.REJECTED : PopupResult.LEFT_OPEN;
    }
    let action: RecordedAction | null = null;
    if (classification.nodeType && result !== PopupResult.LEFT_OPEN) {
      action = {
        kind: RecordedActionKind.WALLET,
        nodeType: classification.nodeType,
        label: `${_.capitalize(classification.kind)} in ${label}`,
        wasRejected: !classification.shouldAccept,
      };
    }
    return { classification, result, action };
  };
}
