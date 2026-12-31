import { getActualValue, waitAndClickText } from "@/electron/simulator/util";
import { DEFAULT_TIMEOUT } from "@/electron/simulator/constant";
import {
  IOpenURLNodeConfig,
  ISolveCaptchaNodeConfig,
  ITypeTextNodeConfig,
  IReloadPageNodeConfig,
  ICloseTabNodeConfig,
  ISelectTabNodeConfig,
  IOpenNewTabNodeConfig,
  IScrollNodeConfig,
  ICrawlTextNodeConfig,
  IClickNodeConfig,
  ICheckElementExistNodeConfig,
  IClickExtensionNodeConfig,
  IUploadFileNodeConfig,
} from "@/electron/type";
import {
  SELECTOR_TYPE,
  CAPTCHA_TYPE,
  BOOLEAN_RESULT,
  SCROLL_DIRECTION,
  SCROLL_TYPE,
  WORKFLOW_TYPE,
} from "@/electron/constant";
import { solveCaptcha, CAPTCHA_METHOD } from "@/electron/service/captcha";
import { getTimeout, saveVariable } from "./nodeHelper";
import { Thread, ThreadManager } from "./threadManager";
import { WorkflowRunnerArgs, NodeHandler } from "./index";

export class BrowserInteraction {
  threadManager: ThreadManager;

  constructor({ threadManager }: WorkflowRunnerArgs) {
    this.threadManager = threadManager;
  }

  openURL: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IOpenURLNodeConfig>({
      flowProfile,
      taskName: "openURL",
      timeout: 0,
      taskFn: async (page, config, listVariable) => {
        const url = getActualValue(config?.url || "", listVariable);
        await page?.goto(url, {
          timeout: getTimeout(config, DEFAULT_TIMEOUT),
        });
        await page?.bringToFront();

        return flowProfile;
      },
    });

  typeText: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ITypeTextNodeConfig>({
      flowProfile,
      taskName: "typeText",
      timeout: getTimeout(flowProfile.config, DEFAULT_TIMEOUT),
      taskFn: async (page, config, listVariable) => {
        const timeout = getTimeout(config, DEFAULT_TIMEOUT);
        const content = getActualValue(config?.content, listVariable);

        if (config?.selectorType === SELECTOR_TYPE.CSS_SELECTOR) {
          const cssSelector = getActualValue(
            config?.cssSelector || "",
            listVariable,
          );
          const locator = page.locator(cssSelector);

          if (config?.shouldClearInput) {
            await locator.waitFor({ timeout });
            await locator.selectText();
            await page?.keyboard.press("Backspace");
          }
          await locator.pressSequentially(content, {
            delay: config?.speed * 1000,
            timeout,
          });
        } else if (config?.selectorType === SELECTOR_TYPE.XPATH_SELECTOR) {
          const xPathSelector = getActualValue(
            config?.xPathSelector || "",
            listVariable,
          );
          const locator = page.locator(`xpath=${xPathSelector}`);

          if (config?.shouldClearInput) {
            await locator.waitFor({ timeout });
            await locator.selectText();
            await page?.keyboard.press("Backspace");
          }
          await locator.pressSequentially(content, {
            delay: config?.speed * 1000,
            timeout,
          });
        }

        return flowProfile;
      },
    });

  click: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IClickNodeConfig>({
      flowProfile,
      taskName: "click",
      timeout: getTimeout(flowProfile.config, DEFAULT_TIMEOUT),
      taskFn: async (page, config, listVariable) => {
        const timeout = getTimeout(config, DEFAULT_TIMEOUT);
        if (config?.selectorType === SELECTOR_TYPE.CSS_SELECTOR) {
          const cssSelector = getActualValue(
            config?.cssSelector || "",
            listVariable,
          );

          const listShadowRoot = (config?.listShadowRoot || []).filter(
            (shadowRootName) => Boolean(shadowRootName),
          );
          if (listShadowRoot.length > 0) {
            await page?.waitForFunction(
              ({ listShadowRoot, cssSelector }) => {
                let shadowRootElement;

                for (const shadowRootName of listShadowRoot) {
                  const currenShadowRoot =
                    document.querySelector(shadowRootName)?.shadowRoot;
                  if (currenShadowRoot) {
                    shadowRootElement = currenShadowRoot;
                  }
                }

                const element = shadowRootElement?.querySelector(cssSelector);
                if (!element) {
                  return false;
                }

                (element as HTMLElement).click();
                return true;
              },
              { listShadowRoot, cssSelector },
              { timeout, polling: 500 },
            );
          } else {
            // can't waiting element inside shadowRoot
            const locator = page.locator(cssSelector);
            await locator.click({ timeout });
          }
        } else if (config?.selectorType === SELECTOR_TYPE.XPATH_SELECTOR) {
          const xPathSelector = getActualValue(
            config?.xPathSelector || "",
            listVariable,
          );
          const locator = page.locator(`xpath=${xPathSelector}`);
          await locator.click({ timeout });
        }

        return flowProfile;
      },
    });

  solveCaptcha: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ISolveCaptchaNodeConfig>({
      flowProfile,
      taskName: "solveCaptcha",

      taskFn: async (page, config, listVariable) => {
        const timeout = getTimeout(config);
        let method = "";
        if (config?.captchaType === CAPTCHA_TYPE.RECAPTCHAV2) {
          method = CAPTCHA_METHOD.RECAPTCHAV2;
        } else if (config?.captchaType === CAPTCHA_TYPE.HCAPTCHA) {
          method = CAPTCHA_METHOD.HCAPTCHA;
        } else if (config?.captchaType === CAPTCHA_TYPE.TURNSTILE_CLOUDFLARE) {
          method = CAPTCHA_METHOD.CLOUDFARE_TURNSTILE;
        }
        const err = await solveCaptcha(
          page,
          method,
          getActualValue(config?.twoCaptchaAPIKey || "", listVariable),
          timeout,
        );
        if (err) {
          throw new Error(err?.message);
        }

        return flowProfile;
      },
    });

  reloadPage: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IReloadPageNodeConfig>({
      flowProfile,
      taskName: "reloadPage",
      timeout: 0,
      taskFn: async (page) => {
        await page?.reload();
        return flowProfile;
      },
    });

  goBackPage: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IReloadPageNodeConfig>({
      flowProfile,
      taskName: "goBackPage",
      timeout: 0,
      taskFn: async (page) => {
        await page?.goBack();
        return flowProfile;
      },
    });

  closeTab: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ICloseTabNodeConfig>({
      flowProfile,
      taskName: "closeTab",
      timeout: 0,
      taskFn: async (page, config, listVariable, flowProfile, browser) => {
        const { threadID } = flowProfile;
        const thread = this.threadManager.getThread(threadID);
        const { listPage } = thread.simulator;
        if (listPage?.length === 0) {
          return flowProfile;
        }

        let selectedTab = config?.selectedTab || 1;
        selectedTab = selectedTab - 1;

        page = listPage[selectedTab];
        await page?.close();
        let newListPage = await browser?.pages();
        newListPage = newListPage || [];

        let currentPageIndex = 0;
        if (newListPage?.length > 0) {
          if (selectedTab < listPage?.length - 1) {
            const nextPage = listPage[selectedTab + 1];
            await nextPage?.bringToFront();
            currentPageIndex = selectedTab;
          } else {
            const previousPage = listPage[selectedTab - 1];
            await previousPage?.bringToFront();
            currentPageIndex = selectedTab - 1;
          }
        }

        const updatedThread: Thread = {
          ...thread,
          simulator: {
            ...thread.simulator,
            listPage: newListPage || [],
            currentPageIndex,
          },
        };
        this.threadManager.updateThread(threadID, updatedThread);
        return flowProfile;
      },
    });

  selectTab: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ISelectTabNodeConfig>({
      flowProfile,
      taskName: "selectTab",
      timeout: 0,
      taskFn: async (page, config) => {
        const { threadID } = flowProfile;
        const thread = this.threadManager.getThread(threadID);

        const { listPage, currentPageIndex, browser } = thread.simulator;
        if (currentPageIndex === null) {
          throw Error("empty page");
        }

        // tabs opened by a click on the website are not in the list yet
        const openedPages = (browser?.pages() || []).filter(
          (openPage) =>
            !listPage.includes(openPage) &&
            !openPage.url().startsWith("chrome-extension://"),
        );
        listPage.push(...openedPages);

        // first tab is 0, second tab is 1, ...
        const selectedTab = config?.selectedTab - 1;
        const isValidSelectedTab = selectedTab < listPage?.length;
        if (!isValidSelectedTab) {
          throw Error("invalid selected tab index");
        }

        page = listPage[selectedTab];
        await page?.bringToFront();
        thread.simulator.currentPageIndex = selectedTab;
        return flowProfile;
      },
    });

  openNewTab: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IOpenNewTabNodeConfig>({
      flowProfile,
      taskName: "openNewTab",
      timeout: 0,
      taskFn: async (page, config) => {
        const { threadID } = flowProfile;
        const thread = this.threadManager.getThread(threadID);
        const { listPage, currentPageIndex, browser } = thread.simulator;
        if (currentPageIndex === null) {
          throw Error("empty page");
        }

        const newPage = await browser?.newPage();
        await newPage?.goto((config as IOpenNewTabNodeConfig).url, {
          timeout: getTimeout(config, DEFAULT_TIMEOUT),
        });
        await newPage?.bringToFront();

        newPage && listPage?.push(newPage);
        const newPageIndex = listPage?.findIndex((page) => page === newPage);
        thread.simulator.currentPageIndex = newPageIndex;
        thread.simulator.listPage = listPage;
        return flowProfile;
      },
    });

  scroll: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IScrollNodeConfig>({
      flowProfile,
      taskName: "scroll",
      timeout: getTimeout(flowProfile.config, DEFAULT_TIMEOUT),
      taskFn: async (page, config, listVariable) => {
        // scroll by coordinnates mode
        if (config?.scrollSelector === SCROLL_TYPE.SCROLL_COORDINATES) {
          const isScrollUp =
            config?.scrollDirection === SCROLL_DIRECTION.SCROLL_DOWN;
          const yAxis = isScrollUp ? config?.yAxis : config?.yAxis * -1;

          await page?.evaluate(
            ({ xAxis, yAxis }: { xAxis: number; yAxis: number }) => {
              window.scrollBy(xAxis, yAxis);
            },
            { xAxis: 0, yAxis },
          );

          // scroll by selector mode
        } else if (config?.scrollSelector === SCROLL_TYPE.SCROLL_SELECTOR) {
          if (config?.selectorType === SELECTOR_TYPE.CSS_SELECTOR) {
            const cssSelector = getActualValue(
              config?.cssSelector || "",
              listVariable,
            );
            await page?.locator(cssSelector).scrollIntoViewIfNeeded({
              timeout: getTimeout(config, DEFAULT_TIMEOUT),
            });
          } else if (config?.selectorType === SELECTOR_TYPE.XPATH_SELECTOR) {
            const xPathSelector = getActualValue(
              config?.xPathSelector || "",
              listVariable,
            );
            await page
              ?.locator(`xpath=${xPathSelector}`)
              .scrollIntoViewIfNeeded({
                timeout: getTimeout(config, DEFAULT_TIMEOUT),
              });
          }
        }

        return flowProfile;
      },
    });

  checkElementExist: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ICheckElementExistNodeConfig>({
      flowProfile,
      taskName: "checkElementExist",
      timeout: getTimeout(flowProfile.config, DEFAULT_TIMEOUT),
      taskFn: async (page, config, listVariable) => {
        let isElementExist = false;

        try {
          const timeout = getTimeout(config, DEFAULT_TIMEOUT);
          if (config?.selectorType === SELECTOR_TYPE.CSS_SELECTOR) {
            const cssSelector = getActualValue(
              config?.cssSelector || "",
              listVariable,
            );
            const locator = page.locator(cssSelector);
            await locator.waitFor({ timeout });
            isElementExist = true;
          } else if (config?.selectorType === SELECTOR_TYPE.XPATH_SELECTOR) {
            const xPathSelector = getActualValue(
              config?.xPathSelector || "",
              listVariable,
            );
            const locator = page.locator(`xpath=${xPathSelector}`);
            await locator.waitFor({ timeout });
            isElementExist = true;
          }
        } catch {}

        return saveVariable(
          flowProfile,
          config?.variable,
          isElementExist ? BOOLEAN_RESULT.TRUE : BOOLEAN_RESULT.FALSE,
        );
      },
    });

  crawlText: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ICrawlTextNodeConfig>({
      flowProfile,
      taskName: "crawlText",
      timeout: getTimeout(flowProfile.config, DEFAULT_TIMEOUT),
      taskFn: async (page, config, listVariable) => {
        const timeout = getTimeout(config, DEFAULT_TIMEOUT);
        let text = null;
        if (config?.selectorType === SELECTOR_TYPE.CSS_SELECTOR) {
          const cssSelector = getActualValue(
            config?.cssSelector || "",
            listVariable,
          );
          text = await page?.locator(cssSelector).textContent({ timeout });
        } else if (config?.selectorType === SELECTOR_TYPE.XPATH_SELECTOR) {
          const xPathSelector = getActualValue(
            config?.xPathSelector || "",
            listVariable,
          );
          text = await page
            ?.locator(`xpath=${xPathSelector}`)
            .textContent({ timeout });
        }

        return saveVariable(flowProfile, config?.variable, text);
      },
    });

  uploadFile: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IUploadFileNodeConfig>({
      flowProfile,
      taskName: "uploadFile",
      timeout: getTimeout(flowProfile.config, DEFAULT_TIMEOUT),
      taskFn: async (page, config, listVariable) => {
        const timeout = getTimeout(config, DEFAULT_TIMEOUT);
        const filePath = getActualValue(config?.filePath || "", listVariable);
        if (!filePath.trim()) {
          throw new Error("Upload file: file path is empty");
        }

        const selector =
          config?.selectorType === SELECTOR_TYPE.XPATH_SELECTOR
            ? `xpath=${getActualValue(config?.xPathSelector || "", listVariable)}`
            : getActualValue(config?.cssSelector || "", listVariable);

        const [fileChooser] = await Promise.all([
          page.waitForEvent("filechooser", { timeout }),
          page.locator(selector).click({ timeout }),
        ]);
        await fileChooser.setFiles([filePath]);

        return flowProfile;
      },
    });

  clickExtension: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IClickExtensionNodeConfig>({
      flowProfile,
      taskName: "clickExtension",
      timeout: 0,
      withExtensionPopup: true,
      taskFn: async (page, config, listVariable) => {
        const text = getActualValue(config?.text || "", listVariable);
        const clicked = await waitAndClickText(text, page);
        if (!clicked) {
          throw new Error(`Element with text "${text}" not found in extension`);
        }
        return flowProfile;
      },
    });
}

export const registerBrowserHandlers = (
  handlers: Map<string, NodeHandler>,
  args: WorkflowRunnerArgs,
) => {
  const browserInteraction = new BrowserInteraction(args);
  handlers.set(WORKFLOW_TYPE.OPEN_URL, browserInteraction.openURL);
  handlers.set(WORKFLOW_TYPE.TYPE_TEXT, browserInteraction.typeText);
  handlers.set(WORKFLOW_TYPE.CLICK, browserInteraction.click);
  handlers.set(WORKFLOW_TYPE.CRAWL_TEXT, browserInteraction.crawlText);
  handlers.set(WORKFLOW_TYPE.SOLVE_CAPTCHA, browserInteraction.solveCaptcha);
  handlers.set(WORKFLOW_TYPE.RELOAD_PAGE, browserInteraction.reloadPage);
  handlers.set(WORKFLOW_TYPE.GO_BACK, browserInteraction.goBackPage);
  handlers.set(WORKFLOW_TYPE.CLOSE_TAB, browserInteraction.closeTab);
  handlers.set(WORKFLOW_TYPE.SELECT_TAB, browserInteraction.selectTab);
  handlers.set(WORKFLOW_TYPE.NEW_TAB, browserInteraction.openNewTab);
  handlers.set(WORKFLOW_TYPE.SCROLL, browserInteraction.scroll);
  handlers.set(
    WORKFLOW_TYPE.CHECK_ELEMENT_EXIST,
    browserInteraction.checkElementExist,
  );
  handlers.set(
    WORKFLOW_TYPE.CLICK_EXTENSION,
    browserInteraction.clickExtension,
  );
  handlers.set(WORKFLOW_TYPE.UPLOAD_FILE, browserInteraction.uploadFile);
};
