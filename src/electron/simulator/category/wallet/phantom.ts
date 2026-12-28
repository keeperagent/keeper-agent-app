import { uid } from "uid";
import { Page, BrowserContext } from "playwright-core";
import {
  IConnectPhantomWalletNodeConfig,
  IFlowProfile,
  IImportPhantomWalletNodeConfig,
  IWorkflowVariable,
  IUnlockPhantomWalletNodeConfig,
} from "@/electron/type";
import { DEFAULT_TIMEOUT } from "@/electron/simulator/constant";
import {
  sleep,
  processSkipSetting,
  waitAndClickText,
  getActualValue,
  getSecretValue,
} from "@/electron/simulator/util";
import { unlockIfAlreadySetUp } from "./existingWallet";
import { fillSecret } from "./fillSecret";

const ONBOARDING_SUBMIT_BUTTON =
  "[data-testid='onboarding-form-submit-button']";

export class PhantomWallet {
  importWallet = async (
    page: Page,
    config: IImportPhantomWalletNodeConfig,
    listVariable: IWorkflowVariable[],
    flowProfile: IFlowProfile,
    browser: BrowserContext | null,
  ): Promise<IFlowProfile | null> => {
    if (processSkipSetting(config, listVariable)) {
      return flowProfile;
    }

    const isAlreadySetUp = await unlockIfAlreadySetUp(
      browser,
      {
        walletName: "Phantom",
        url: `chrome-extension://${config?.extensionID}/popup.html`,
        passwordSelector: "input[name='password']",
        unlockButtonSelector: "xpath=//button[contains(text(), 'Unlock')]",
      },
      getActualValue(config?.password || "", listVariable),
    );
    if (isAlreadySetUp) {
      return flowProfile;
    }

    await sleep(300);
    const tempPage = await browser?.newPage();
    await tempPage?.goto(
      `chrome-extension://${config?.extensionID}/onboarding.html?restore=true`,
      { timeout: DEFAULT_TIMEOUT },
    );

    await sleep(300);
    await tempPage
      ?.locator("xpath=//button[contains(text(), 'I Already Have a Wallet')]")
      .click({ timeout: DEFAULT_TIMEOUT });

    await sleep(300);
    await tempPage
      ?.locator("xpath=//div[contains(text(), 'Import Recovery Phrase')]")
      .click({ timeout: DEFAULT_TIMEOUT });

    await sleep(300);
    const seedPhrase = getSecretValue(config?.seedPhrase || "", listVariable);
    const password = getActualValue(config?.password || "", listVariable);
    const listWord = seedPhrase?.split(" ");
    for (let i = 0; i < listWord?.length; i++) {
      await fillSecret(
        tempPage?.locator(
          `input[data-testid='secret-recovery-phrase-word-input-${i}']`,
        ),
        listWord[i],
        `seed word ${i + 1}`,
      );
    }

    await sleep(300);
    await tempPage
      ?.locator(ONBOARDING_SUBMIT_BUTTON)
      .click({ timeout: DEFAULT_TIMEOUT });

    await sleep(500);
    await tempPage
      ?.locator(ONBOARDING_SUBMIT_BUTTON)
      .click({ timeout: DEFAULT_TIMEOUT });

    // create password
    await sleep(300);
    await fillSecret(
      tempPage?.locator("input[name='password']"),
      password,
      "password",
    );

    await sleep(300);
    await fillSecret(
      tempPage?.locator("input[name='confirmPassword']"),
      password,
      "confirm password",
    );

    await sleep(300);
    await tempPage
      ?.locator(
        `input[data-testid='onboarding-form-terms-of-service-checkbox']`,
      )
      .click({ timeout: DEFAULT_TIMEOUT });

    await sleep(300);
    await tempPage
      ?.locator(ONBOARDING_SUBMIT_BUTTON)
      .click({ timeout: DEFAULT_TIMEOUT });

    await sleep(300);
    await this.completeUsernameScreen(tempPage!);

    try {
      await sleep(300);
      await tempPage
        ?.locator("xpath=//button[contains(text(), 'Get Started')]")
        .click({ timeout: 5000 });
    } catch {}

    // clean up, close side panel if it exists
    await sleep(3000);
    try {
      const cdpSession = await browser?.newCDPSession(page);
      const targets = await cdpSession?.send("Target.getTargets");
      const { targetInfos = [] } = targets || {};
      for (const targetInfo of targetInfos || []) {
        const targetUrl = targetInfo?.url || "";
        if (
          targetUrl?.includes("chrome-extension://") &&
          targetUrl?.includes("popup.html") &&
          targetUrl?.includes(config?.extensionID!)
        ) {
          try {
            await cdpSession?.send("Target.closeTarget", {
              targetId: targetInfo.targetId,
            });
          } catch {}
        }
      }
      await cdpSession?.detach();
    } catch {}

    await tempPage?.close();
    return flowProfile;
  };

  // add random ending makes it unique
  private completeUsernameScreen = async (page: Page) => {
    const usernameInput = page.locator("input#username").first();
    const username = await usernameInput.inputValue();
    await usernameInput.fill(`${username.slice(0, 14)}${uid(3)}`);
    await sleep(1000);
    await page
      .getByRole("button", { name: "Continue", exact: true })
      .click({ timeout: DEFAULT_TIMEOUT });
  };

  unlockWallet = async (
    page: Page,
    config: IUnlockPhantomWalletNodeConfig,
    listVariable: IWorkflowVariable[],
    flowProfile: IFlowProfile,
  ): Promise<IFlowProfile | null> => {
    if (processSkipSetting(config, listVariable)) {
      return flowProfile;
    }

    await page?.goto(`chrome-extension://${config?.extensionID}/popup.html`, {
      timeout: 5000,
    });

    // type password
    await sleep(500);
    const password = getActualValue(config?.password || "", listVariable);
    await sleep(100);
    await page
      ?.locator("input[name='password']")
      .pressSequentially(password, { delay: 50, timeout: 5000 });

    // click "Unlock" button
    await sleep(300);
    await page
      ?.locator("xpath=//button[contains(text(), 'Unlock')]")
      .click({ timeout: 5000 });
    await sleep(300);

    return flowProfile;
  };

  connectWallet = async (
    page: Page,
    config: IConnectPhantomWalletNodeConfig,
    listVariable: IWorkflowVariable[],
    flowProfile: IFlowProfile,
  ): Promise<IFlowProfile | null> => {
    if (processSkipSetting(config, listVariable)) {
      return flowProfile;
    }

    await sleep(1000);
    const isClicked = await waitAndClickText("Connect", page);
    if (!isClicked) {
      throw new Error(`Button "Connect" not found in Phantom popup`);
    }

    return flowProfile;
  };

  clickConfirm = async (
    page: Page,
    config: IConnectPhantomWalletNodeConfig,
    listVariable: IWorkflowVariable[],
    flowProfile: IFlowProfile,
  ): Promise<IFlowProfile | null> => {
    if (processSkipSetting(config, listVariable)) {
      return flowProfile;
    }

    await sleep(1000);
    const isClicked = await waitAndClickText("Confirm", page);
    if (!isClicked) {
      throw new Error(`Button "Confirm" not found in Phantom popup`);
    }

    return flowProfile;
  };
}
