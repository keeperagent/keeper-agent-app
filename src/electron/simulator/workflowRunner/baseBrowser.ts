import { BrowserContext } from "playwright-core";
import fs from "fs-extra";
import _ from "lodash";
import { preferenceService } from "@/electron/service/preference";
import { ISlot, SlotPool } from "@/electron/service/limit/slotPool";
import { logEveryWhere } from "@/electron/service/util";
import { IProfileProxy } from "@/electron/type";
import { browserDownloader } from "@/electron/service/browserDownloader";
import {
  LIST_NETWORK_PROTOCOL,
  UNABLE_TO_GET_PROXY,
} from "@/electron/constant";
import {
  ISimulator,
  calculateWindowPositions,
  getBaseProfilePath,
  getDeviceSize,
  getProfilePath,
  safeCloseSimulator,
} from "@/electron/simulator/util";
import {
  raceWithSignal,
  waitWithSignal,
} from "@/electron/simulator/nodeContext";
import { chromium } from "@/electron/service/stealthBrowser";
import { IExtension } from "@/electron/type";
import { extensionDB } from "@/electron/database/extension";
import { createBaseProfileExtension } from "@/electron/service/extension";

// a profile has thousands of small files, so many copies at once make each other slow
const MAX_PARALLEL_COPY = 2;
const copyPool = new SlotPool(() => MAX_PARALLEL_COPY);

let baseProfileInitPromise: Promise<void> | null = null;
export const ensureBaseProfile = async (): Promise<void> => {
  const baseProfilePath = getBaseProfilePath();
  const isExist = fs.pathExistsSync(baseProfilePath);
  const isEmpty = !isExist || fs.readdirSync(baseProfilePath).length === 0;
  if (!isEmpty) {
    return;
  }

  if (!baseProfileInitPromise) {
    baseProfileInitPromise = (async () => {
      const [allExtension] = await extensionDB.getListExtension();
      const listExtensionPath =
        allExtension?.data
          ?.map((extension: IExtension) => extension?.storedAtPath || "")
          ?.filter((extPath: string) => Boolean(extPath))
          .join(",") || "";
      await createBaseProfileExtension(listExtensionPath);
    })().finally(() => {
      baseProfileInitPromise = null;
    });
  }

  await baseProfileInitPromise;
};

export class BaseBrowser {
  private windowPosition: {
    [threadID: string]: { x: number; y: number };
  };
  private lastWindowPositionKey: string; // to trigger recaculate window position

  constructor() {
    this.windowPosition = {};
    this.lastWindowPositionKey = "";
  }

  async createBrowser({
    profileName,
    signal,
    isTemporary,
    threadID,
    profileProxy,
    userAgent,
    windowWidth,
    windowHeight,
    isFullScreen,
    totalScreen,
    defaultOpenUrl,
  }: {
    profileName: string;
    signal: AbortSignal; // when it is aborted, the browser that is opening is closed again
    isTemporary?: boolean; // the profile folder is made new for each launch
    threadID: string;
    profileProxy: IProfileProxy;
    userAgent?: string;
    windowWidth?: number;
    windowHeight?: number;
    isFullScreen?: boolean;
    totalScreen?: number;
    defaultOpenUrl?: string;
  }): Promise<[ISimulator | null, Error | null]> {
    let simulator: ISimulator | null = null;
    try {
      signal.throwIfAborted();
      const args = [
        "--disable-prompt-on-repost",
        "--no-default-browser-check",
        "--disable-notifications",
        "--disable-client-side-phishing-detection",
        "--disable-speech-api",
        "--no-first-run",
        "--lang=en-US",
        "-disable-features=site-per-process",
      ];

      if (!isFullScreen && windowWidth && windowHeight) {
        const { width, height } = getDeviceSize();
        const windowPositionKey = this.getWindowPositionKey(
          width,
          height,
          windowWidth,
          windowHeight,
          totalScreen || 1,
        );
        if (windowPositionKey !== this.lastWindowPositionKey) {
          this.windowPosition = calculateWindowPositions(
            width,
            height,
            windowWidth,
            windowHeight,
            totalScreen || 1,
          );
          this.lastWindowPositionKey = windowPositionKey;
        }

        args.push(`--window-size=${windowWidth},${windowHeight}`);
        const position = this.windowPosition[threadID];
        args.push(`--window-position=${position?.x},${position?.y}`);
      } else {
        args.push(`--start-maximized`);
      }

      const { isUseProxy, proxy } = profileProxy;
      if (isUseProxy) {
        const protocol =
          _.find(LIST_NETWORK_PROTOCOL, {
            value: proxy?.protocol,
          })?.prefix || "";
        const ip = proxy?.ip;
        const port = proxy?.port;

        if (!ip || !port) {
          return [null, Error(UNABLE_TO_GET_PROXY)];
        }

        args.push(`--proxy-server=${protocol}${ip}:${port}`);
        logEveryWhere({ message: `Creating browser with proxy ${ip}:${port}` });
      }

      const [preference, err] = await preferenceService.getOnePreference();
      if (err || !preference) {
        return [null, err];
      }

      const chromiumExecutablePath =
        preference?.customChromePath ||
        browserDownloader.getChromiumExecutablePath();

      if (!chromiumExecutablePath) {
        return [
          null,
          Error(
            "No browser found. Please download Chromium from the Browser tab first.",
          ),
        ];
      }

      const profileFolderPath = getProfilePath(profileName);
      const [err1, isCreateNewFolder] = await this.createProfileFolder(
        profileFolderPath,
        isTemporary,
        signal,
      );
      if (err1) {
        return [null, err1];
      }

      const contextOptions: Parameters<
        typeof chromium.launchPersistentContext
      >[1] = {
        executablePath: chromiumExecutablePath,
        headless: false,
        ignoreDefaultArgs: ["--enable-automation", "--disable-extensions"],
        args,
        timeout: 30000,
        viewport: null,
      };

      if (userAgent) {
        contextOptions.userAgent = userAgent;
      }

      if (isUseProxy && proxy?.username && proxy?.password) {
        const protocol =
          _.find(LIST_NETWORK_PROTOCOL, {
            value: proxy?.protocol,
          })?.prefix || "";
        contextOptions.proxy = {
          server: `${protocol}${proxy.ip}:${proxy.port}`,
          username: proxy.username,
          password: proxy.password,
        };
      }

      signal.throwIfAborted();
      const browser: BrowserContext = await chromium.launchPersistentContext(
        profileFolderPath,
        contextOptions,
      );
      // from here on the browser is open, so every error below must close it
      simulator = {
        browser,
        listPage: [],
        browserProcessId: this.getBrowserProcessId(browser),
        currentPageIndex: 0, // assign first tab is current page
        isCreateNewFolder,
      };
      signal.throwIfAborted();

      const newPage = await browser.newPage();
      const pages = browser.pages();
      for (let i = 0; i < pages.length; i++) {
        const pageUrl = pages[i]?.url();
        if (pageUrl == "about:blank" && pages[i] !== newPage) {
          await pages[i]?.close();
        }
      }
      await waitWithSignal(300, signal);

      if (!isFullScreen && windowWidth && windowHeight) {
        await newPage?.setViewportSize({
          width: windowWidth,
          height: windowHeight,
        });
      }

      if (defaultOpenUrl) {
        await raceWithSignal(newPage.goto(defaultOpenUrl), signal);
      }

      signal.throwIfAborted();
      simulator.listPage = [newPage];
      return [simulator, null];
    } catch (err: any) {
      logEveryWhere({ message: `createBrowser() error: ${err?.message}` });
      if (simulator) {
        await safeCloseSimulator(simulator);
      }
      return [null, err];
    }
  }

  private getBrowserProcessId(browser: BrowserContext): number | null {
    try {
      return (
        (browser as any)._connection?.toImpl?.(browser)?._browser?.options
          ?.browserProcess?.process?.pid || null
      );
    } catch {
      return null;
    }
  }

  getWindowPositionKey(
    screenWidth: number,
    screenHeight: number,
    pageWidth: number,
    pageHeight: number,
    totalScreen: number,
  ): string {
    return `${screenWidth}-${screenHeight}-${pageWidth}-${pageHeight}-${totalScreen}`;
  }

  private async createProfileFolder(
    profileFolderPath: string,
    isTemporary: boolean = false,
    signal?: AbortSignal,
  ): Promise<[Error | null, boolean]> {
    // a copy that is cut off must never look like a finished profile
    const copyingPath = `${profileFolderPath}.copying`;
    let slot: ISlot | null = null;
    try {
      const isExist = await fs.pathExists(profileFolderPath);
      if (isExist && !isTemporary) {
        return [null, false];
      }

      slot = await copyPool.acquire({ ownerId: profileFolderPath, signal });
      if (isExist) {
        // only remove temp profile folder
        await fs.rm(profileFolderPath, { recursive: true, maxRetries: 15 });
      }
      await ensureBaseProfile();
      await fs.remove(copyingPath);
      await fs.copy(getBaseProfilePath(), copyingPath, { overwrite: true });
      await fs.move(copyingPath, profileFolderPath);
      return [null, true];
    } catch (err: any) {
      await fs.remove(copyingPath).catch(() => {});
      return [err, false];
    } finally {
      slot?.release();
      copyPool.removeOwner(profileFolderPath);
    }
  }
}
