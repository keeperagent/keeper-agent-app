import { BrowserContext, Page } from "playwright-core";
import UserAgent from "user-agents";
import { BaseBrowser } from "./baseBrowser";
import { runWithRetry } from "./nodeAttempt";
import { getTimeout } from "./nodeHelper";
import {
  ISimulator,
  getTempProfileName,
  removeTempProfile,
  sleep,
  processSkipSetting,
  safeCloseSimulator,
} from "@/electron/simulator/util";
import { DEFAULT_TIMEOUT } from "@/electron/simulator/constant";
import {
  IFlowProfile,
  ISwitchWindowNodeConfig,
  IWorkflowVariable,
  IProfileProxy,
  INodeConfig,
} from "@/electron/type";
import { WINDOW_TYPE, USER_AGENT_CATEGORY } from "@/electron/constant";
import { getNodeContext } from "@/electron/simulator/nodeContext";
import type { ISlot } from "@/electron/service/limit/slotPool";
import { browserSlotPool } from "@/electron/simulator/browserSlotPool";
import { logEveryWhere } from "@/electron/service/util";
import { IHandoffSession } from "@/electron/type";
import { RunResources } from "@/electron/simulator/workflow/runResources";

const MAP_USER_AGENT_PLATFORM: { [category: string]: string } = {
  [USER_AGENT_CATEGORY.MACOS]: "MacIntel",
  [USER_AGENT_CATEGORY.WINDOW]: "Win32",
};

export type Thread = {
  simulator: ISimulator;
  opening: Promise<Error | null> | null; // set while the browser opens
};

const getUserAgent = (
  campaignConfig: IFlowProfile["campaignConfig"],
): string => {
  const platform =
    MAP_USER_AGENT_PLATFORM[campaignConfig?.userAgentCategory || ""];
  if (!campaignConfig?.isUseRandomUserAgent || !platform) {
    return "";
  }
  return new UserAgent([/Chrome/, { platform }]).random().toString();
};

// @ThreadManager class owns the browsers of one run
export class ThreadManager {
  private baseBrowser: BaseBrowser;
  private mapThread: { [threadID: string]: Thread };
  private runId: string;
  private numberOfLaunch = 0;
  private session: IHandoffSession | null = null;
  readonly resources: RunResources;
  // browsers the user opens by hand never wait for a free slot
  private isOpenedByUser: boolean;

  constructor({
    runId,
    resources,
    isOpenedByUser,
  }: {
    runId: string;
    resources: RunResources;
    isOpenedByUser?: boolean;
  }) {
    this.isOpenedByUser = Boolean(isOpenedByUser);
    this.runId = runId;
    this.resources = resources;
    this.baseBrowser = new BaseBrowser();
    this.mapThread = {};
  }

  setSession = (session: IHandoffSession | null): void => {
    this.session = session;
  };

  // takes the browser of a thread out of this run without closing it. The caller owns it now
  takeSimulator = (threadID: string): ISimulator | null => {
    const simulator = this.mapThread[threadID]?.simulator;
    delete this.mapThread[threadID];
    return simulator?.browser ? simulator : null;
  };

  private getProfileName(flowProfile: IFlowProfile): string {
    if (flowProfile?.isSaveProfile) {
      return flowProfile?.profile?.profileFolder!;
    }
    this.numberOfLaunch += 1;
    return getTempProfileName(
      this.runId,
      `${flowProfile.threadID}-${this.numberOfLaunch}`,
    );
  }

  getThread = (threadId: string): Thread => {
    return this.mapThread[threadId];
  };

  updateThread = (threadId: string, thread: Thread) => {
    this.mapThread[threadId] = thread;
  };

  hasBrowser = (threadId: string): boolean => {
    const simulator = this.mapThread[threadId]?.simulator;
    return Boolean(simulator?.browser) && !simulator.slot?.isReleased();
  };

  // a rerun goes on with the browser of the previous job, unless it crashed or was closed
  shouldKeepBrowser = (threadId: string): boolean => {
    const simulator = this.mapThread[threadId]?.simulator;
    return Boolean(simulator?.isFromPreviousJob) && this.hasBrowser(threadId);
  };

  // waits until a browser slot is free
  private takeSlot = async (): Promise<ISlot> => {
    const nodeContext = getNodeContext();
    const acquire = () =>
      browserSlotPool.acquire({
        ownerId: this.runId,
        isForced: this.isOpenedByUser,
        signal: nodeContext?.signal,
      });
    if (!nodeContext?.waitWithoutNodeSlot || browserSlotPool.isFree()) {
      return acquire();
    }
    nodeContext.setIsWaitingBrowser?.(true);
    try {
      return await nodeContext.waitWithoutNodeSlot(acquire);
    } finally {
      nodeContext.setIsWaitingBrowser?.(false);
    }
  };

  private openBrowser = async (
    thread: Thread,
    flowProfile: IFlowProfile,
  ): Promise<Error | null> => {
    const { threadID, profile } = flowProfile;
    // an open browser from the previous job (handoffToNext), its pages are as they were
    const profileId = profile?.id || 0;
    let simulator = (await this.session?.takeSimulator(profileId)) || null;
    if (simulator) {
      simulator.isFromPreviousJob = true;
    } else {
      const slot = await this.takeSlot();
      // its browser had to close: open a new one in the same folder, it is still logged in
      const keptProfileName = this.session?.takeClosedBrowserFolder(profileId);
      let err: Error | null = null;
      try {
        [simulator, err] = await this.launchBrowser(
          flowProfile,
          keptProfileName,
        );
      } catch (launchErr: any) {
        err = launchErr;
      }
      if (simulator === null || err) {
        slot.release();
        if (keptProfileName) {
          this.session?.saveClosedBrowserFolder(profileId, keptProfileName); // for the next try
        }
        return err || Error("can not open browser");
      }
      simulator.isFromPreviousJob = Boolean(keptProfileName);
      simulator.slot = slot;
      simulator.browser?.once("close", slot.release); // also when the user closes the window
    }

    // the thread was stopped while its browser was opening: nobody else will close it
    if (this.mapThread[threadID] !== thread) {
      await safeCloseSimulator(simulator);
      return Error("Browser closed");
    }
    thread.simulator = simulator;
    return null;
  };

  private launchBrowser = async (
    flowProfile: IFlowProfile,
    keptProfileName?: string,
  ): Promise<[ISimulator | null, Error | null]> => {
    const { threadID, profile, campaignConfig } = flowProfile;
    const profileName = keptProfileName || this.getProfileName(flowProfile);
    const isNewTempProfile = !keptProfileName && !flowProfile?.isSaveProfile;

    const profileProxy: IProfileProxy = {
      isUseProxy: Boolean(campaignConfig?.isUseProxy),
      proxy: profile?.proxy,
    };

    const [newSimulator, err] = await this.baseBrowser.createBrowser({
      profileName,
      signal: getNodeContext()?.signal || new AbortController().signal,
      isTemporary: isNewTempProfile,
      threadID,
      profileProxy,
      userAgent: getUserAgent(campaignConfig),
      windowWidth: campaignConfig?.windowWidth,
      windowHeight: campaignConfig?.windowHeight,
      isFullScreen: campaignConfig?.isFullScreen,
      totalScreen: campaignConfig?.totalScreen,
      defaultOpenUrl: campaignConfig?.defaultOpenUrl,
    });
    if (newSimulator === null || err) {
      if (isNewTempProfile) {
        await removeTempProfile(profileName);
      }
      return [null, err];
    }

    if (isNewTempProfile || keptProfileName) {
      newSimulator.tempProfileName = profileName;
    }
    return [newSimulator, null];
  };

  // @openBrowser: is Node need browser to run
  getOrCreateThread = async ({
    flowProfile,
    openBrowser,
  }: {
    flowProfile: IFlowProfile;
    openBrowser: boolean;
  }): Promise<[IFlowProfile, Error | null]> => {
    const { threadID } = flowProfile;

    try {
      this.resources.assertOpen(); // a late node must not open a browser after Stop
      if (!this.mapThread?.[threadID]) {
        // assign @page, @browser with null very soon to prevent create too redundant simulator
        this.mapThread[threadID] = {
          simulator: {
            browser: null,
            listPage: [],
            currentPageIndex: null,
            isCreateNewFolder: false,
            browserProcessId: null,
          },
          opening: null,
        };
      }
      const thread = this.mapThread?.[threadID];

      if (thread?.simulator?.browser === null && openBrowser) {
        thread.opening = this.openBrowser(thread, flowProfile);
        try {
          const err = await thread.opening;
          if (err) {
            return [flowProfile, err];
          }
        } finally {
          thread.opening = null;
        }
      }

      return [flowProfile, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getOrCreateThread() error: ${err?.message}, threadID: ${threadID}`,
      });
      return [flowProfile, err];
    }
  };

  private cleanUpThread = async (threadID: string): Promise<void> => {
    const thread = this.mapThread[threadID];
    if (!thread) {
      return;
    }

    // first, so a browser that is still opening sees that nobody wants it any more
    delete this.mapThread[threadID];
    if (thread.opening) {
      await thread.opening.catch(() => null); // it closes itself, wait until the profile folder is free
    }
    await safeCloseSimulator(thread.simulator);
    thread.simulator.browser = null;
    thread.simulator.browserProcessId = null;
  };

  // closes the browser of one thread, or all of them without @threadID
  stopThread = async (threadID?: string): Promise<void> => {
    const listThreadID =
      threadID === undefined ? Object.keys(this.mapThread) : [threadID];
    await Promise.all(listThreadID.map(this.cleanUpThread));
  };

  /**
   * Runs one node: skip setting, browser, wallet popup, retry and timeout. A node only brings @taskFn.
   * @timeout is the "Timeout" of the node, pass 0 when nothing may stop it
   */
  runNormalTask = async <T>({
    flowProfile,
    taskFn,
    timeout = getTimeout(flowProfile.config),
    taskName,
    withExtensionPopup,
    withoutBrowser,
  }: {
    flowProfile: IFlowProfile;
    taskFn: (
      page: Page,
      config: T,
      listVariable: IWorkflowVariable[],
      flowProfile: IFlowProfile,
      browser: BrowserContext | null,
    ) => Promise<IFlowProfile | null>;
    timeout?: number;
    taskName: string;
    withExtensionPopup?: boolean;
    withoutBrowser?: boolean;
  }): Promise<[IFlowProfile | null, Error | null]> => {
    try {
      const { threadID, listVariable = [] } = flowProfile;
      const config = flowProfile?.config as T;
      if (processSkipSetting(config as INodeConfig, listVariable)) {
        return [flowProfile, null];
      }

      let err;
      [flowProfile, err] = await this.getOrCreateThread({
        flowProfile,
        openBrowser: !withoutBrowser,
      });
      if (err != null) {
        return [flowProfile, err];
      }

      // the user can press Pause while the profile waits for a browser, or while it opens
      const nodeContext = getNodeContext();
      if (nodeContext?.holdWhilePaused) {
        flowProfile = await nodeContext.holdWhilePaused(flowProfile);
        nodeContext.signal.throwIfAborted(); // stopped while it was held
      }

      const simulator = this.mapThread[threadID]?.simulator;
      if (!simulator && !withoutBrowser) {
        return [flowProfile, Error("empty browser")];
      }
      const {
        listPage = [],
        currentPageIndex = null,
        browser = null,
      } = simulator || {};
      if (currentPageIndex === null && !withoutBrowser) {
        return [flowProfile, Error("empty page")];
      }
      let page: any;
      if (currentPageIndex !== null) {
        page = listPage[currentPageIndex];
      }

      if (withExtensionPopup) {
        [page, err] = await this.switchWindow(
          flowProfile,
          WINDOW_TYPE.POPUP_WINDOW,
        );
        if (err) {
          return [flowProfile, err];
        }
      }

      const newFlowProfile = await runWithRetry({
        task: () => taskFn(page, config, listVariable, flowProfile, browser),
        taskName,
        maxRetries: (config as any)?.retry || 0,
        timeout,
      });

      if (withExtensionPopup) {
        [, err] = await this.switchWindow(flowProfile, WINDOW_TYPE.MAIN_WINDOW);
        if (err) {
          return [flowProfile, err];
        }
      }
      return [newFlowProfile || flowProfile, null];
    } catch (err: any) {
      logEveryWhere({
        message: `runNormalTask ${taskName}() error: ${err?.message}`,
      });
      return [flowProfile, err];
    }
  };

  // goes to the wallet popup of the node, or back to the website
  private switchWindow = async (
    { threadID, config }: IFlowProfile,
    windowType: WINDOW_TYPE,
  ): Promise<[Page | null, Error | null]> => {
    const switchWindowConfig: ISwitchWindowNodeConfig = {
      windowType,
      name: "",
      sleep: 0,
      expectedExtensionID: (config as { extensionID?: string })?.extensionID,
    };
    const [, err, page] = await this.getExtensionPage({
      config: switchWindowConfig,
      threadID,
      listVariable: [],
    });
    return [page, err];
  };

  // the "Switch window" node, and the wallet nodes that work in a popup
  getExtensionPage = async (
    flowProfile: IFlowProfile,
  ): Promise<[IFlowProfile | null, Error | null, Page | null]> => {
    try {
      const { threadID, listVariable = [] } = flowProfile;
      const config = flowProfile?.config as ISwitchWindowNodeConfig;
      const simulator = this.mapThread[threadID]?.simulator;
      const currentPage =
        simulator?.listPage[simulator.currentPageIndex || 0] || null;

      if (processSkipSetting(config, listVariable)) {
        return [flowProfile, null, currentPage];
      }
      if (!simulator?.browser) {
        return [flowProfile, Error("browser is not running"), currentPage];
      }

      if (config?.windowType === WINDOW_TYPE.MAIN_WINDOW) {
        const [mainPage] = simulator.browser.pages();
        simulator.listPage = [mainPage]; // clear other page
        simulator.currentPageIndex = 0;
        return [flowProfile, null, mainPage];
      }

      const extensionPage = await this.waitForExtensionPage(
        simulator.browser,
        config,
      );
      if (!extensionPage) {
        return [
          flowProfile,
          Error("Can not find extension popup"),
          currentPage,
        ];
      }

      // the place in our own list. The browser can have more tabs, for example one the website opened
      if (!simulator.listPage.includes(extensionPage)) {
        simulator.listPage.push(extensionPage);
      }
      simulator.currentPageIndex = simulator.listPage.indexOf(extensionPage);
      return [flowProfile, null, extensionPage];
    } catch (err: any) {
      logEveryWhere({ message: `getExtensionPage() error: ${err?.message}` });
      return [flowProfile, err, null];
    }
  };

  // a popup needs a moment to open: look for it every second
  private waitForExtensionPage = async (
    browser: BrowserContext,
    config: ISwitchWindowNodeConfig,
  ): Promise<Page | null> => {
    const extensionUrlPrefix = config?.expectedExtensionID
      ? `chrome-extension://${config.expectedExtensionID}/`
      : "chrome-extension://";
    const timeout = getTimeout(config, DEFAULT_TIMEOUT);
    const endTime = Date.now() + timeout;

    while (Date.now() <= endTime) {
      const extensionPage = browser
        .pages()
        .find((page) => page.url().startsWith(extensionUrlPrefix));
      if (extensionPage) {
        return extensionPage;
      }
      await sleep(1000);
    }
    return null;
  };
}
