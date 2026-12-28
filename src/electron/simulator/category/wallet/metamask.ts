import { Page, BrowserContext } from "playwright-core";
import {
  IFlowProfile,
  IImportMetamaskNodeConfig,
  IWorkflowVariable,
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

export class Metamask {
  import = async (
    page: Page,
    config: IImportMetamaskNodeConfig,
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
        walletName: "MetaMask",
        url: `chrome-extension://${config?.extensionID}/home.html#unlock`,
        passwordSelector: "input[data-testid='unlock-password']",
        unlockButtonSelector: "button[data-testid='unlock-submit']",
      },
      getActualValue(config?.password || "", listVariable),
    );
    if (isAlreadySetUp) {
      return flowProfile;
    }

    const tempPage = await browser?.newPage();
    await tempPage?.goto(
      `chrome-extension://${config?.extensionID}/home.html#onboarding/welcome`,
      { timeout: config?.timeout! * 3000 || DEFAULT_TIMEOUT },
    );

    // click Agree checkbox
    await sleep(100);
    await tempPage?.locator("input[id='onboarding__terms-checkbox']").click();

    // click Import an exist wallet button
    await sleep(100);
    await tempPage
      ?.locator("button[data-testid='onboarding-import-wallet']")
      .click();

    // go to next page
    await sleep(100);
    await tempPage
      ?.locator("button[data-testid='metametrics-no-thanks']")
      .click();

    const seedPhrase = getSecretValue(config?.seedPhrase || "", listVariable);
    const password = getActualValue(config?.password || "", listVariable);
    const listWord = seedPhrase?.split(" ");

    // type phrase into input
    for (let i = 0; i < listWord?.length; i++) {
      await fillSecret(
        tempPage?.locator(`#import-srp__srp-word-${i}`),
        listWord[i],
        `seed word ${i + 1}`,
      );
    }

    await sleep(100);
    await tempPage?.locator("button[data-testid='import-srp-confirm']").click();

    // go to next page
    // type password
    await sleep(100);
    await fillSecret(
      tempPage?.locator("input[data-testid='create-password-new']"),
      password,
      "password",
    );

    // type confirm password
    await fillSecret(
      tempPage?.locator("input[data-testid='create-password-confirm']"),
      password,
      "confirm password",
    );

    // click check box
    await sleep(100);
    await tempPage
      ?.locator("input[data-testid='create-password-terms']")
      .click();

    // click Create Wallet button
    await sleep(100);
    await tempPage
      ?.locator("button[data-testid='create-password-import']")
      .click();

    // go to next page
    // Click "Got it" button
    await sleep(1000);
    await tempPage
      ?.locator("button[data-testid='onboarding-complete-done']")
      .click();

    // Click "Next" button
    await sleep(1000);
    await tempPage?.locator("button[data-testid='pin-extension-next']").click();

    // Click "Done" button
    await sleep(1000);
    await tempPage?.locator("button[data-testid='pin-extension-done']").click();

    // go to next page
    await tempPage?.goto(
      `chrome-extension://${config?.extensionID}/home.html#`,
    );

    // Close Popup
    try {
      await sleep(300);
      await tempPage?.locator("button[data-testid='popover-close']").click();
    } catch {}

    await tempPage?.reload();
    await tempPage?.close();
    return flowProfile;
  };

  unlock = async (
    page: Page,
    config: IImportMetamaskNodeConfig,
    listVariable: IWorkflowVariable[],
    flowProfile: IFlowProfile,
  ): Promise<IFlowProfile | null> => {
    if (processSkipSetting(config, listVariable)) {
      return flowProfile;
    }

    await page?.goto(
      `chrome-extension://${config?.extensionID}/home.html#unlock`,
      { timeout: config?.timeout! * 3000 || DEFAULT_TIMEOUT },
    );

    // type password
    await sleep(100);
    const password = getActualValue(config?.password || "", listVariable);
    await page
      ?.locator("input[data-testid='unlock-password']")
      .pressSequentially(password, {
        delay: 50,
        timeout: config?.timeout! * 3000 || DEFAULT_TIMEOUT,
      });

    // click Unlock button
    await sleep(100);
    await page?.locator("button[data-testid='unlock-submit']").click();
    await sleep(500);

    return flowProfile;
  };

  connect = async (
    page: Page,
    config: IImportMetamaskNodeConfig,
    listVariable: IWorkflowVariable[],
    flowProfile: IFlowProfile,
  ): Promise<IFlowProfile | null> => {
    if (processSkipSetting(config, listVariable)) {
      return flowProfile;
    }

    await sleep(1000);
    const isClicked = await waitAndClickText("Connect", page);
    if (!isClicked) {
      throw new Error(`Button "Connect" not found in MetaMask popup`);
    }

    return flowProfile;
  };

  approve = async (
    page: Page,
    config: IImportMetamaskNodeConfig,
    listVariable: IWorkflowVariable[],
    flowProfile: IFlowProfile,
  ): Promise<IFlowProfile | null> => {
    if (processSkipSetting(config, listVariable)) {
      return flowProfile;
    }

    const isClicked = await waitAndClickText("Approve", page);
    if (!isClicked) {
      throw new Error(`Button "Approve" not found in MetaMask popup`);
    }
    return flowProfile;
  };

  cancel = async (
    page: Page,
    config: IImportMetamaskNodeConfig,
    listVariable: IWorkflowVariable[],
    flowProfile: IFlowProfile,
  ): Promise<IFlowProfile | null> => {
    if (processSkipSetting(config, listVariable)) {
      return flowProfile;
    }

    const isClicked = await waitAndClickText("Cancel", page);
    if (!isClicked) {
      throw new Error(`Button "Cancel" not found in MetaMask popup`);
    }
    return flowProfile;
  };

  confirm = async (
    page: Page,
    config: IImportMetamaskNodeConfig,
    listVariable: IWorkflowVariable[],
    flowProfile: IFlowProfile,
  ): Promise<IFlowProfile | null> => {
    if (processSkipSetting(config, listVariable)) {
      return flowProfile;
    }

    const isClicked = await waitAndClickText("Confirm", page);
    if (!isClicked) {
      throw new Error(`Button "Confirm" not found in MetaMask popup`);
    }
    return flowProfile;
  };
}
