import { BrowserContext } from "playwright-core";
import { DEFAULT_TIMEOUT } from "@/electron/simulator/constant";
import { sleep } from "@/electron/simulator/util";

export type UnlockScreen = {
  walletName: string;
  url: string;
  passwordSelector: string;
  unlockButtonSelector: string;
};

export const unlockIfAlreadySetUp = async (
  browser: BrowserContext | null,
  unlockScreen: UnlockScreen,
  password: string,
): Promise<boolean> => {
  if (!browser) {
    return false;
  }

  const checkPage = await browser.newPage();
  try {
    await checkPage.goto(unlockScreen.url, { timeout: DEFAULT_TIMEOUT });

    const unlockButton = checkPage
      .locator(unlockScreen.unlockButtonSelector)
      .first();
    const passwordInput = checkPage
      .locator(unlockScreen.passwordSelector)
      .first();

    // if no unlock screen then the wallet is new
    try {
      await passwordInput.waitFor({ timeout: 5000 });
    } catch {
      return false;
    }

    await passwordInput.pressSequentially(password, {
      delay: 50,
      timeout: DEFAULT_TIMEOUT,
    });
    await sleep(100);
    await unlockButton.click({ timeout: DEFAULT_TIMEOUT });

    try {
      await passwordInput.waitFor({
        state: "hidden",
        timeout: 5000,
      });
    } catch {
      throw new Error(
        `${unlockScreen.walletName} is already set up in this profile, but the password did not unlock it. Check the password of this node.`,
      );
    }
    return true;
  } finally {
    await checkPage.close();
  }
};
