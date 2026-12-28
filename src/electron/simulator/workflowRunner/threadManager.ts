import { BrowserContext, Page } from "playwright-core";
import UserAgent from "user-agents";
import { BaseBrowser } from "./baseBrowser";
import {
  ISimulator,
  getTempProfileName,
  removeTempProfile,
  sleep,
  processSkipSetting,
  hideSecretsInError,
  safeCloseSimulator,
} from "@/electron/simulator/util";
import { DEFAULT_TIMEOUT } from "@/electron/simulator/constant";
import {
  IFlowProfile,
  ISwitchWindowNodeConfig,
  IWorkflowVariable,
  IProfileProxy,
  INodeConfig,
  IEVMSnipeContractNodeConfig,
  ISnipeContractInput,
} from "@/electron/type";
import { WINDOW_TYPE, USER_AGENT_CATEGORY } from "@/electron/constant";
import {
  createChildController,
  getNodeContext,
  raceWithSignal,
  runInNode,
  waitWithSignal,
  NODE_TIMEOUT_MESSAGE,
} from "@/electron/simulator/nodeContext";
import {
  canSendAgain,
  isTransactionMaybeSent,
  ITransactionResult,
} from "@/electron/simulator/category/onchain/transaction/service";
import { buildEventAbi } from "@/electron/simulator/category/onchain/evmContractSniper/eventAbi";
import type { ISlot } from "@/electron/service/limit/slotPool";
import { browserSlotPool } from "@/electron/simulator/browserSlotPool";
import { logEveryWhere } from "@/electron/service/util";
import { IHandoffSession } from "@/electron/type";
import { EVMContractSnipperManager } from "@/electron/simulator/category/onchain/evmContractSniper";
import { nodeEndpointDB } from "@/electron/database/nodeEndpoint";
import { ContractSniper } from "@/electron/simulator/category/onchain/evmContractSniper/contractSniper";
import { RunResources } from "@/electron/simulator/workflow/runResources";

// A node hits its timeout, but it already sent a transaction: did it work or not?
// It gets 15 more seconds to find out. It can not send anything new in this time
const WAIT_FOR_RESULT_AFTER_TIMEOUT_MS = 15_000;

export type Thread = {
  simulator: ISimulator;
  opening: Promise<Error | null> | null; // set while the browser opens
};

// @ThreadManager class owns the browsers of one run
export class ThreadManager {
  private baseBrowser: BaseBrowser;
  private mapThread: { [threadID: string]: Thread };
  private evmContractSnipperManager: EVMContractSnipperManager;
  private runId: string;
  private numberOfLaunch = 0;
  private session: IHandoffSession | null = null;
  readonly resources: RunResources;
  // browsers the user opens by hand never wait for a free slot
  private isOpenedByUser: boolean;

  constructor({
    runId,
    resources,
    evmContractSnipperManager,
    isOpenedByUser,
  }: {
    runId: string;
    resources: RunResources;
    evmContractSnipperManager: EVMContractSnipperManager;
    isOpenedByUser?: boolean;
  }) {
    this.isOpenedByUser = Boolean(isOpenedByUser);
    this.runId = runId;
    this.resources = resources;
    this.baseBrowser = new BaseBrowser();
    this.mapThread = {};
    this.evmContractSnipperManager = evmContractSnipperManager;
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
    if (!nodeContext?.waitOutsideNodeSlot || browserSlotPool.isFree()) {
      return acquire();
    }
    return nodeContext.waitOutsideNodeSlot(acquire);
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

    // set user agent
    let userAgent = "";
    if (campaignConfig?.isUseRandomUserAgent) {
      if (campaignConfig?.userAgentCategory === USER_AGENT_CATEGORY.MACOS) {
        userAgent = new UserAgent([
          /Chrome/,
          {
            platform: "MacIntel",
          },
        ])
          ?.random()
          ?.toString();
      } else if (
        campaignConfig?.userAgentCategory === USER_AGENT_CATEGORY.WINDOW
      ) {
        userAgent = new UserAgent([
          /Chrome/,
          {
            platform: "Win32",
          },
        ])
          ?.random()
          .toString();
      }
    }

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
      userAgent,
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

  runNormalTask = async <T>({
    flowProfile,
    taskFn,
    timeout,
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
      let err;
      [flowProfile, err] = await this.getOrCreateThread({
        flowProfile,
        openBrowser: !withoutBrowser,
      });
      if (err != null) {
        return [flowProfile, err];
      }

      const { threadID, listVariable = [] } = flowProfile;
      const thread = this.mapThread?.[threadID];
      const config = flowProfile?.config as T;

      if (!thread?.simulator && !withoutBrowser) {
        return [flowProfile, Error("empty browser")];
      }
      const {
        listPage = [],
        currentPageIndex = null,
        browser = null,
      } = thread?.simulator || {};
      if (currentPageIndex === null && !withoutBrowser) {
        return [flowProfile, Error("empty page")];
      }
      let page: any;

      if (currentPageIndex !== null) {
        page = listPage[currentPageIndex];
      }

      let switchWindowConfig: ISwitchWindowNodeConfig = {
        windowType: WINDOW_TYPE.POPUP_WINDOW,
        name: "",
        sleep: 0,
        expectedExtensionID: (config as { extensionID?: string })?.extensionID,
      };
      let tempFlowProfile: IFlowProfile = {
        config: switchWindowConfig,
        threadID: flowProfile?.threadID,
        listVariable: [],
      };

      const shouldSkipNode = processSkipSetting(
        config as INodeConfig,
        listVariable,
      );
      if (withExtensionPopup && !shouldSkipNode) {
        // switch to popup
        const [, err, extensionPage] =
          await this.getExtensionPage(tempFlowProfile);
        if (err) {
          return [flowProfile, err];
        }
        if (!extensionPage) {
          return [flowProfile, Error("can not find extenstion popup")];
        }

        page = extensionPage;
      }

      // run actual task here
      const maxRetries = (config as any)?.retry || 0;
      let attempt = 0;
      let newFlowProfile: IFlowProfile | null = null;
      let taskError: Error | null = null;

      while (attempt <= maxRetries) {
        const listTransaction: ITransactionResult[] = [];
        try {
          newFlowProfile = await this.runAttempt(
            () => taskFn(page, config, listVariable, flowProfile, browser),
            listTransaction,
            timeout,
          );
          taskError = null;
          break;
        } catch (retryErr: any) {
          hideSecretsInError(retryErr); // before the log, the node and Telegram get it
          taskError = retryErr;
          if (getNodeContext()?.signal.aborted) {
            break; // stopped by the user
          }
          if (!canSendAgain(listTransaction)) {
            logEveryWhere({
              ...getNodeContext()?.logInfo,
              message: `runNormalTask ${taskName}() does not retry, a transaction was sent: ${retryErr?.message}`,
            });
            break;
          }
          if (attempt < maxRetries) {
            logEveryWhere({
              message: `runNormalTask ${taskName}() failed (attempt ${attempt + 1}/${maxRetries + 1}), retrying error: ${retryErr?.message}`,
            });
          }
          attempt++;
        }
      }

      if (taskError) {
        throw taskError;
      }

      if (withExtensionPopup && !shouldSkipNode) {
        // switch back to main page
        switchWindowConfig = {
          ...switchWindowConfig,
          windowType: WINDOW_TYPE.MAIN_WINDOW,
        };
        tempFlowProfile = { ...tempFlowProfile, config: switchWindowConfig };
        const [, err] = await this.getExtensionPage(tempFlowProfile);
        if (err) {
          return [flowProfile, err];
        }
      }

      if (newFlowProfile) {
        flowProfile = newFlowProfile;
      }

      return [flowProfile, null];
    } catch (err: any) {
      logEveryWhere({
        message: `runNormalTask ${taskName}() error: ${err?.message}`,
      });
      return [flowProfile, err];
    }
  };

  // One try of a node. When it is over, by a timeout or by Stop, its code can send nothing any more
  private runAttempt = async <T>(
    task: () => Promise<T>,
    listTransaction: ITransactionResult[],
    timeout?: number,
  ): Promise<T> => {
    const nodeContext = getNodeContext();
    const { controller, removeListener } = createChildController(
      nodeContext?.signal,
    );
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (timeout) {
      timer = setTimeout(
        () => controller.abort(Error(NODE_TIMEOUT_MESSAGE)),
        timeout,
      );
    }

    const running = runInNode(
      {
        signal,
        listTransaction,
        logInfo: nodeContext?.logInfo || {},
        mapSecret: nodeContext?.mapSecret || new Map(),
        waitOutsideNodeSlot: nodeContext?.waitOutsideNodeSlot,
        pipelineExecutionId: nodeContext?.pipelineExecutionId,
      },
      task,
    );

    try {
      return await raceWithSignal(running, signal);
    } catch (err: any) {
      const isTimeout = signal.aborted && !nodeContext?.signal.aborted;
      if (isTimeout && listTransaction.some(isTransactionMaybeSent)) {
        // it looks for the result one last time. Its answer says more than "Timeout"
        return await Promise.race([
          running,
          waitWithSignal(
            WAIT_FOR_RESULT_AFTER_TIMEOUT_MS,
            nodeContext?.signal,
          ).then(() => {
            throw err;
          }),
        ]);
      }
      throw err;
    } finally {
      clearTimeout(timer);
      removeListener();
      controller.abort(Error("The processor already ended"));
      nodeContext?.listTransaction.push(...listTransaction);
    }
  };

  getExtensionPage = async (
    flowProfile: IFlowProfile,
  ): Promise<[IFlowProfile | null, Error | null, Page | null]> => {
    try {
      const { threadID, listVariable = [] } = flowProfile;
      const config = flowProfile?.config as ISwitchWindowNodeConfig;
      const thread = this.mapThread?.[threadID];
      const { simulator } = thread;
      let { listPage = [], currentPageIndex } = simulator;
      let page = listPage[currentPageIndex || 0];

      if (processSkipSetting(config, listVariable)) {
        return [flowProfile, null, page];
      }

      if (!thread || !thread.simulator) {
        return [flowProfile, Error("simulator is not running"), page];
      }
      const { browser } = thread?.simulator;
      if (!browser) {
        return [flowProfile, Error("browser is not running"), page];
      }

      if (config?.windowType === WINDOW_TYPE.MAIN_WINDOW) {
        listPage = await browser.pages();
        page = listPage[0];
        listPage = [page]; // clear other page
        this.mapThread[threadID].simulator.listPage = listPage;
        this.mapThread[threadID].simulator.currentPageIndex = 0;
        return [flowProfile, null, page];
      }

      let extensionPage = null;
      let extensionPageIndex = null;
      const startTime = new Date().getTime();
      const timeout = (config?.timeout || 0) * 1000 || DEFAULT_TIMEOUT;
      const extensionUrlPrefix = config?.expectedExtensionID
        ? `chrome-extension://${config.expectedExtensionID}/`
        : "chrome-extension://";

      while (true) {
        const currentTime = new Date().getTime();
        if (currentTime - startTime > timeout) {
          break;
        }

        listPage = await browser?.pages();
        for (let i = 0; i < listPage.length; i++) {
          if (listPage?.[i]?.url()?.startsWith(extensionUrlPrefix)) {
            extensionPage = listPage?.[i];
            extensionPageIndex = i;
            break;
          }
        }

        if (extensionPage !== null) {
          break;
        }

        await sleep(1000);
      }

      if (extensionPage === null) {
        return [flowProfile, Error("Can not find extension popup"), page];
      }

      this.mapThread[threadID].simulator.listPage.push(extensionPage);
      this.mapThread[threadID].simulator.currentPageIndex = extensionPageIndex;
      return [
        flowProfile,
        null,
        this.mapThread[threadID].simulator.listPage[extensionPageIndex || 0],
      ];
    } catch (err: any) {
      logEveryWhere({ message: `getExtensionPage() error: ${err?.message}` });
      return [flowProfile, err, null];
    }
  };

  getContractSniper = async (
    nodeConfig: IEVMSnipeContractNodeConfig,
  ): Promise<ContractSniper | null> => {
    if (!nodeConfig?.nodeEndpointGroupId) {
      return null;
    }
    const [listNodeProvider] = await nodeEndpointDB.getListEndpointUrl(
      nodeConfig?.nodeEndpointGroupId!,
    );
    let input = nodeConfig?.input as ISnipeContractInput;

    const parsedContractAbi: any[] = JSON.parse(
      nodeConfig?.contractAbi || "[]",
    );
    const eventAbi = buildEventAbi(parsedContractAbi, nodeConfig?.eventName);
    if (!eventAbi) {
      throw new Error("Event not found in contract ABI");
    }
    input = { ...input, eventAbi, listNodeEndpoint: listNodeProvider };

    return this.evmContractSnipperManager.getContractSniper(input);
  };
}
