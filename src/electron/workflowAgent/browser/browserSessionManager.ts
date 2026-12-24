// Opens and closes the recording browser, one at a time.
// Each session starts with a fresh copy of the base profile, so nothing from
// an earlier session (wallet, cookies) changes what is recorded. The copy is
// deleted when the session ends.
import path from "path";
import fs from "fs-extra";
import { uid } from "uid";
import { EXTENSION_NAME_SEARCH } from "@/electron/constant";
import { extensionDB } from "@/electron/database/extension";
import { logEveryWhere } from "@/electron/service/util";
import { StopSignal } from "@/electron/simulator/stopSignal";
import { getProfilePath, safeCloseSimulator } from "@/electron/simulator/util";
import { BaseBrowser } from "@/electron/simulator/workflowRunner/baseBrowser";
import { checkBrowserUrl } from "./urlPolicy";
import type { WalletName } from "../catalog/types";
import { WALLET_EXTENSIONS } from "../toolOutput/walletExtensions";
import {
  BrowserSession,
  type LaunchedBrowser,
  type SessionOptions,
} from "./browserSession";
import type { WalletTarget } from "./popupWatcher";
import { prepareTestWallet } from "./testWallet";

export const RECORDING_PROFILE = "wfa_explore_temp";
const PROFILE_KEY = "wfa_explore";
const WINDOW_WIDTH = 1280;
const WINDOW_HEIGHT = 800;

export type StartedSession = { sessionId: string; url: string };

// a Chrome holding the folder leaves a SingletonLock symlink
export const isProfileFolderInUse = (profileFolder: string): boolean => {
  try {
    fs.lstatSync(path.join(profileFolder, "SingletonLock"));
    return true;
  } catch {
    return false;
  }
};

const launchBrowser = async (): Promise<
  [LaunchedBrowser | null, Error | null]
> => {
  const [simulator, err] = await new BaseBrowser(
    new StopSignal(),
  ).createBrowser({
    profileName: RECORDING_PROFILE,
    profileKey: PROFILE_KEY,
    threadID: PROFILE_KEY,
    profileProxy: { isUseProxy: false },
    windowWidth: WINDOW_WIDTH,
    windowHeight: WINDOW_HEIGHT,
    totalScreen: 1,
  });
  if (err || !simulator?.browser) {
    return [null, err || Error("The recording browser did not open")];
  }
  return [
    {
      context: simulator.browser,
      page: simulator.listPage[0],
      close: () => safeCloseSimulator(simulator),
    },
    null,
  ];
};

const resolveInstalledWallet = async (
  name: WalletName,
): Promise<WalletTarget | null> => {
  const wallet = WALLET_EXTENSIONS.find((item) => item.key === name);
  const nameSearch = EXTENSION_NAME_SEARCH[wallet?.extension || ""];
  const [found, err] = await extensionDB.getListExtensionByName([nameSearch]);
  if (err || !found?.[nameSearch]) {
    return null;
  }
  return { name, extensionId: found[nameSearch] };
};

// nothing of the session stays on disk
const removeSessionProfile = (): void => {
  try {
    fs.rmSync(getProfilePath(RECORDING_PROFILE), {
      recursive: true,
      force: true,
      maxRetries: 15,
    });
  } catch {
    // still in use: the next start replaces it
  }
};

type StartOptions = Omit<SessionOptions, "sessionId" | "wallet"> & {
  url: string;
  wallet?: WalletName;
};

export class BrowserSessionManager {
  private sessions = new Map<string, BrowserSession>();

  private isStarting = false;

  // a session whose window was closed stays readable: its recorded nodes survive
  get = (sessionId: string): BrowserSession | undefined =>
    this.sessions.get(sessionId);

  start = async (
    options: StartOptions,
  ): Promise<[StartedSession | null, Error | null]> => {
    const openSessions = [...this.sessions.values()].filter(
      (session) => !session.isClosed,
    );
    if (openSessions.length > 0 || this.isStarting) {
      return [null, Error("Another recording is running. Finish it first.")];
    }
    this.isStarting = true;
    try {
      return await this.launchSession(options);
    } finally {
      this.isStarting = false;
    }
  };

  private launchSession = async (
    options: StartOptions,
  ): Promise<[StartedSession | null, Error | null]> => {
    const urlCheck = checkBrowserUrl(options.url, options);
    if (!urlCheck.ok) {
      return [null, Error(urlCheck.reason)];
    }

    let wallet: WalletTarget | undefined;
    if (options.wallet) {
      const installedWallet = await resolveInstalledWallet(options.wallet);
      wallet = installedWallet || undefined;
      if (!wallet) {
        return [
          null,
          Error(`${options.wallet} is not installed in the app (Extensions).`),
        ];
      }
    }
    if (isProfileFolderInUse(getProfilePath(RECORDING_PROFILE))) {
      return [
        null,
        Error("The recording browser is already open. Close it and try again."),
      ];
    }

    const [browser, err] = await launchBrowser();
    if (err || !browser) {
      return [null, err];
    }

    if (wallet) {
      const walletProblem = await prepareTestWallet(
        browser.context,
        browser.page,
        wallet,
      );
      if (walletProblem) {
        logEveryWhere({
          message: `[Recording] test wallet setup failed (${wallet.name}): ${walletProblem}`,
        });
        await browser.close().catch(() => {});
        removeSessionProfile();
        return [
          null,
          Error(
            `${walletProblem} The recording was stopped: without the wallet, its steps cannot be recorded. Tell the user the reason; do not start the session again unless they ask.`,
          ),
        ];
      }
    }

    const sessionId = `x_${uid(10)}`;
    const session = new BrowserSession(browser, {
      ...options,
      wallet,
      sessionId,
    });
    // the user closed the window: keep what was recorded
    browser.context.on("close", () => session.markClosedByUser());
    this.sessions.set(sessionId, session);
    const opened = await session.goto(options.url);
    if (!opened.ok) {
      await this.end(sessionId);
      return [null, Error(opened.error || "Could not open the page")];
    }

    return [{ sessionId, url: opened.url || options.url }, null];
  };

  end = async (sessionId: string): Promise<BrowserSession | undefined> => {
    const session = this.sessions.get(sessionId);
    this.sessions.delete(sessionId);
    await session?.close();
    removeSessionProfile();
    return session;
  };

  closeAll = async (): Promise<void> => {
    const sessions = [...this.sessions.values()];
    this.sessions.clear();
    await Promise.all(sessions.map((session) => session.close()));
    removeSessionProfile();
  };
}

export const browserSessionManager = new BrowserSessionManager();
