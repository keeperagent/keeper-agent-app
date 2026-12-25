import {
  CAPTCHA_TYPE,
  SCROLL_DIRECTION,
  SCROLL_TYPE,
  SELECTOR_TYPE,
  WINDOW_TYPE,
  WORKFLOW_TYPE,
} from "@/electron/constant";
import {
  NODE_ACTION,
  DEFAULT_TIMEOUT,
  DEFAULT_EXTENSION_TIMEOUT,
} from "@/electron/simulator/constant";
import type {
  ICheckElementExistNodeConfig,
  IClickExtensionNodeConfig,
  IClickNodeConfig,
  ICloseTabNodeConfig,
  ICrawlTextNodeConfig,
  IGoBackNodeConfig,
  IOpenNewTabNodeConfig,
  IOpenURLNodeConfig,
  IReloadPageNodeConfig,
  IScrollNodeConfig,
  ISelectTabNodeConfig,
  ISolveCaptchaNodeConfig,
  ISwitchWindowNodeConfig,
  ITypeTextNodeConfig,
  IUploadFileNodeConfig,
} from "@/electron/type";
import {
  defineCatalogEntry,
  checkRequiredFields,
  VARIABLE_NAME_RULE,
} from "../defineEntry";
import {
  CatalogCategory,
  type CatalogCommonDefaults,
  type CatalogEntry,
  type FieldSpec,
} from "../types";
import { DEFAULT_ACTIONS, FIXED_ACTIONS, commonDefaults } from "./common";

// Every browser form shows timeout with default DEFAULT_TIMEOUT and retry 0.
const BROWSER_COMMON_DEFAULTS = commonDefaults(DEFAULT_TIMEOUT);

const CSS_MODE = { selectorType: SELECTOR_TYPE.CSS_SELECTOR };

const selectorField = (what: string): FieldSpec => ({
  path: "cssSelector",
  type: "selector",
  description: `Selector of ${what}: CSS, or XPath written as xpath=//button[normalize-space(.)="Swap"] (saved in XPath mode). Put a variable that stands for text inside quotes: ...="{{TOKEN}}". Never invent one: use the user's, a reference workflow's, or a recorded one; otherwise leave it empty (needs input).`,
  allowVariable: true,
});

const openUrl = defineCatalogEntry<IOpenURLNodeConfig>({
  type: WORKFLOW_TYPE.OPEN_URL,
  title: "Open a URL in the current tab",
  category: CatalogCategory.BROWSER,
  when: "Go to a web page in the current tab (the first step of most browser flows).",
  notWhen:
    "Not to keep the current page open (use NEW_TAB). Never use a URL found only by web search (phishing).",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    {
      path: "url",
      type: "string",
      description:
        "Full https URL from the user or a reference workflow; may contain variables.",
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  required: ["url"],
  examples: [
    {
      description: "Open Uniswap",
      fields: { url: "https://app.uniswap.org/swap" },
    },
  ],
});

const openNewTab = defineCatalogEntry<IOpenNewTabNodeConfig>({
  type: WORKFLOW_TYPE.NEW_TAB,
  title: "Open a URL in a new tab (and switch to it)",
  category: CatalogCategory.BROWSER,
  when: "Open a second page while keeping the current one; later nodes act on the new tab.",
  notWhen:
    "Not for the first page (use OPEN_URL). Variables are NOT replaced in this URL: write it literally.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    {
      path: "url",
      type: "string",
      description:
        "Full https URL, written literally (the runner does not replace {{variables}} here).",
      allowVariable: false,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  required: ["url"],
  examples: [
    {
      description: "Open the explorer in a new tab",
      fields: { url: "https://etherscan.io" },
    },
  ],
});

const tabIndexField = (meaning: string): FieldSpec => ({
  path: "selectedTab",
  type: "number",
  unit: "tab position, 1 = first tab",
  default: 1,
  description: meaning,
  allowVariable: false,
});

const selectTab = defineCatalogEntry<ISelectTabNodeConfig>({
  type: WORKFLOW_TYPE.SELECT_TAB,
  title: "Switch to a browser tab by position",
  category: CatalogCategory.BROWSER,
  when: "Make another open tab the current one (e.g. back to the first tab after NEW_TAB).",
  notWhen: "Not for wallet popups (wallet nodes find their popup themselves).",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    tabIndexField("Tab to switch to. Fails when that tab does not exist."),
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  required: ["selectedTab"],
  examples: [
    { description: "Back to the first tab", fields: { selectedTab: 1 } },
  ],
});

const closeTab = defineCatalogEntry<ICloseTabNodeConfig>({
  type: WORKFLOW_TYPE.CLOSE_TAB,
  title: "Close a browser tab by position",
  category: CatalogCategory.BROWSER,
  when: "Close a tab you opened with NEW_TAB once you are done with it.",
  notWhen:
    "Default tab 1 is the FIRST tab (usually the main page): set the position of the tab you opened.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    tabIndexField("Tab to close; the next (or previous) tab becomes current."),
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  required: ["selectedTab"],
  examples: [
    { description: "Close the second tab", fields: { selectedTab: 2 } },
  ],
});

const goBack = defineCatalogEntry<IGoBackNodeConfig>({
  type: WORKFLOW_TYPE.GO_BACK,
  title: "Go back to the previous page",
  category: CatalogCategory.BROWSER,
  when: "Return to the previous page of the current tab, like the browser's Back button.",
  notWhen:
    "Not after NEW_TAB (the new tab has no history): use SELECT_TAB or CLOSE_TAB.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  required: [],
  examples: [{ description: "Go back", fields: {} }],
});

const reloadPage = defineCatalogEntry<IReloadPageNodeConfig>({
  type: WORKFLOW_TYPE.RELOAD_PAGE,
  title: "Reload the current page",
  category: CatalogCategory.BROWSER,
  when: "Refresh the page (e.g. after connecting a wallet, so the dApp shows the connected state).",
  notWhen: "Not to wait for content (use CHECK_ELEMENT_EXIST).",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  required: [],
  examples: [{ description: "Reload", fields: {} }],
});

const click = defineCatalogEntry<IClickNodeConfig>({
  type: WORKFLOW_TYPE.CLICK,
  title: "Click an element on the page",
  category: CatalogCategory.BROWSER,
  when: "Click a button, link or any element of the web page; waits up to the timeout for it to be clickable.",
  notWhen:
    "Not for wallet popups (use the wallet's connect/confirm nodes). Fails when the selector matches several elements.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [selectorField("the element to click")],
  fixedDefaults: { ...DEFAULT_ACTIONS, ...CSS_MODE },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  required: ["cssSelector"],
  examples: [
    {
      description: "Click Review (XPath)",
      fields: {
        cssSelector: 'xpath=//button[normalize-space(.)="Review"]',
      },
    },
    {
      description: "Click Review (CSS)",
      fields: { cssSelector: '[data-testid="review-button"]' },
    },
  ],
});

const typeText = defineCatalogEntry<ITypeTextNodeConfig>({
  type: WORKFLOW_TYPE.TYPE_TEXT,
  title: "Type text into an input",
  category: CatalogCategory.BROWSER,
  when: "Type a value (amount, search text, address) into an input of the web page.",
  notWhen:
    "Never type secrets (seed phrase, private key, wallet password): wallet nodes handle those.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    selectorField("the input"),
    {
      path: "content",
      type: "string",
      description:
        "Text to type; use variables for values from the prompt, e.g. {{AMOUNT}}.",
      allowVariable: true,
    },
    {
      path: "shouldClearInput",
      type: "boolean",
      default: true,
      description:
        "Clear the input first. Keep true for amounts (inputs often start with 0).",
      allowVariable: false,
    },
    {
      path: "speed",
      type: "number",
      unit: "seconds between key presses (0 = as fast as possible)",
      default: 0,
      description: "Typing delay per character; 0.05 looks human.",
      allowVariable: false,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS, ...CSS_MODE },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  required: ["cssSelector", "content"],
  examples: [
    {
      description: "Type the amount (XPath)",
      fields: {
        cssSelector: 'xpath=//input[@placeholder="0.0"]',
        content: "{{AMOUNT}}",
        shouldClearInput: true,
      },
    },
    {
      description: "Type the amount (CSS)",
      fields: {
        cssSelector: '[data-testid="amount-input-in"]',
        content: "{{AMOUNT}}",
        shouldClearInput: true,
      },
    },
  ],
});

const isScrollComplete = (config: Record<string, unknown>) => {
  if (config.scrollSelector === SCROLL_TYPE.SCROLL_SELECTOR) {
    return checkRequiredFields(config, ["scrollSelector", "cssSelector"]);
  }
  return checkRequiredFields(config, [
    "scrollSelector",
    "scrollDirection",
    "yAxis",
  ]);
};

const scroll = defineCatalogEntry<IScrollNodeConfig>({
  type: WORKFLOW_TYPE.SCROLL,
  title: "Scroll the page (by pixels or to an element)",
  category: CatalogCategory.BROWSER,
  when: "Only for lazy-loaded lists or pages that load more content on scroll.",
  notWhen: "Not before a click: CLICK already scrolls its element into view.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    {
      path: "scrollSelector",
      type: "enum",
      enum: Object.values(SCROLL_TYPE),
      default: SCROLL_TYPE.SCROLL_COORDINATES,
      description:
        "SCROLL_COORDINATES scrolls by yAxis pixels; SCROLL_SELECTOR scrolls an element into view.",
      allowVariable: false,
    },
    {
      path: "scrollDirection",
      type: "enum",
      enum: Object.values(SCROLL_DIRECTION),
      default: SCROLL_DIRECTION.SCROLL_DOWN,
      description: "Direction for SCROLL_COORDINATES.",
      allowVariable: false,
    },
    {
      path: "yAxis",
      type: "number",
      unit: "pixels",
      default: 500,
      description: "Distance for SCROLL_COORDINATES.",
      allowVariable: false,
    },
    selectorField("the element to scroll to (SCROLL_SELECTOR only)"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS, ...CSS_MODE },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  required: ["scrollSelector"],
  isConfigComplete: isScrollComplete,
  examples: [
    {
      description: "Scroll down one screen",
      fields: {
        scrollSelector: "SCROLL_COORDINATES",
        scrollDirection: "SCROLL_DOWN",
        yAxis: 800,
      },
    },
    {
      description: "Scroll to the rewards (XPath)",
      fields: {
        scrollSelector: "SCROLL_SELECTOR",
        cssSelector: 'xpath=//*[@id="rewards"]',
      },
    },
  ],
});

const crawlText = defineCatalogEntry<ICrawlTextNodeConfig>({
  type: WORKFLOW_TYPE.CRAWL_TEXT,
  title: "Read the text of an element into a variable",
  category: CatalogCategory.BROWSER,
  when: "Read a value shown on the page (points, balance, tx hash) and store it for later nodes.",
  notWhen:
    "Not to test whether something is on the page (use CHECK_ELEMENT_EXIST). Fails if the element never appears.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    selectorField("the element whose text to read"),
    {
      path: "variable",
      type: "variableRef",
      default: "CRAWL_TEXT",
      description: `Variable that receives the element's text. ${VARIABLE_NAME_RULE}`,
      allowVariable: false,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS, ...CSS_MODE },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "text",
    description: "Text content of the element",
  },
  required: ["cssSelector", "variable"],
  examples: [
    {
      description: "Read the points (XPath)",
      fields: {
        cssSelector: 'xpath=//*[@data-testid="points"]',
        variable: "POINTS",
      },
    },
    {
      description: "Read the points (CSS)",
      fields: { cssSelector: '[data-testid="points"]', variable: "POINTS" },
    },
  ],
});

const checkElementExist = defineCatalogEntry<ICheckElementExistNodeConfig>({
  type: WORKFLOW_TYPE.CHECK_ELEMENT_EXIST,
  title: "Check whether an element appears (stores TRUE or FALSE)",
  category: CatalogCategory.BROWSER,
  when: "Wait up to the timeout for an element and store TRUE/FALSE; use it before optional steps (cookie banner, Connect, Approve).",
  notWhen:
    "It never fails: branch on its variable with CHECK_CONDITION or a skip rule.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    selectorField("the element to look for"),
    {
      path: "variable",
      type: "variableRef",
      default: "IS_ELEMENT_EXIST",
      description: `Variable that receives "TRUE" or "FALSE" (text). ${VARIABLE_NAME_RULE}`,
      allowVariable: false,
    },
  ],
  // The form forces both actions to CONTINUE_RUN: a missing element is not an error.
  fixedDefaults: {
    onSuccess: NODE_ACTION.CONTINUE_RUN,
    onError: NODE_ACTION.CONTINUE_RUN,
    ...CSS_MODE,
  },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: '"TRUE" or "FALSE" (text)',
    description: "Whether the element appeared",
  },
  required: ["cssSelector", "variable"],
  examples: [
    {
      description: "Is the Connect button shown? (XPath)",
      fields: {
        cssSelector: 'xpath=//button[normalize-space(.)="Connect"]',
        variable: "NEED_CONNECT",
      },
    },
    {
      description: "Is the Connect button shown? (CSS)",
      fields: {
        cssSelector: '[data-testid="connect-button"]',
        variable: "NEED_CONNECT",
      },
    },
  ],
});

// These forms default to the longer extension timeout.
const POPUP_COMMON_DEFAULTS: CatalogCommonDefaults = {
  ...BROWSER_COMMON_DEFAULTS,
  timeout: DEFAULT_EXTENSION_TIMEOUT / 1000,
};

const switchWindow = defineCatalogEntry<ISwitchWindowNodeConfig>({
  type: WORKFLOW_TYPE.SWITCH_WINDOW,
  title: "Switch between the main window and an extension popup",
  category: CatalogCategory.BROWSER,
  when: "Go to the popup of a browser extension that has no node of its own, then come back to the main window.",
  notWhen:
    "Finds extension popups only, not a website's own popup or tab (SELECT_TAB). Wallet nodes and CLICK_EXTENSION find their popup themselves.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    {
      path: "windowType",
      type: "enum",
      enum: Object.values(WINDOW_TYPE),
      default: WINDOW_TYPE.POPUP_WINDOW,
      description:
        "POPUP_WINDOW: the extension popup, waits up to the timeout for it; MAIN_WINDOW: back to the first tab, required after the popup.",
      allowVariable: false,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: POPUP_COMMON_DEFAULTS,
  version: "v1.1",
  required: ["windowType"],
  examples: [
    {
      description: "Go to the extension popup",
      fields: { windowType: "POPUP_WINDOW" },
    },
  ],
});

const clickExtension = defineCatalogEntry<IClickExtensionNodeConfig>({
  type: WORKFLOW_TYPE.CLICK_EXTENSION,
  title: "Click a button in a browser extension's popup",
  category: CatalogCategory.BROWSER,
  when: "Click by its text in the popup of an extension that has no node of its own.",
  notWhen:
    "Not for MetaMask, Rabby, Phantom or Martian (use their connect/confirm nodes), and not for the web page (use CLICK).",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    {
      path: "text",
      type: "string",
      description:
        'Exact text of the button in the popup, e.g. "Approve", from the user or a reference workflow.',
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: POPUP_COMMON_DEFAULTS,
  version: "v1.1",
  required: ["text"],
  examples: [
    { description: "Approve in the popup", fields: { text: "Approve" } },
  ],
});

const uploadFile = defineCatalogEntry<IUploadFileNodeConfig>({
  type: WORKFLOW_TYPE.UPLOAD_FILE,
  title: "Upload a file from the computer to the page",
  category: CatalogCategory.BROWSER,
  when: "Click the page's upload button and choose a file, e.g. an avatar or a token image.",
  notWhen:
    "Do not put a CLICK on the upload button before it: this node clicks it. Never invent the file path.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    selectorField("the button that opens the file chooser"),
    {
      path: "filePath",
      type: "string",
      description:
        "Absolute path of the file, from the user or a variable such as {{IMAGE_PATH}} (GENERATE_IMAGE).",
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS, ...CSS_MODE },
  commonDefaults: BROWSER_COMMON_DEFAULTS,
  version: "v1.1",
  required: ["cssSelector", "filePath"],
  examples: [
    {
      description: "Upload a generated image (XPath)",
      fields: {
        cssSelector: 'xpath=//button[normalize-space(.)="Upload"]',
        filePath: "{{IMAGE_PATH}}",
      },
    },
    {
      description: "Upload a generated image (CSS)",
      fields: { cssSelector: "#upload", filePath: "{{IMAGE_PATH}}" },
    },
  ],
});

const solveCaptcha = defineCatalogEntry<ISolveCaptchaNodeConfig>({
  type: WORKFLOW_TYPE.SOLVE_CAPTCHA,
  title: "Solve a captcha on the page with 2Captcha",
  category: CatalogCategory.BROWSER,
  when: "The page shows a reCAPTCHA v2, hCaptcha or Cloudflare Turnstile and the user has a 2Captcha account.",
  notWhen:
    "Only when the user says the site shows a captcha. It does not press the page's submit button: add a CLICK after it.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    {
      path: "captchaType",
      type: "enum",
      enum: Object.values(CAPTCHA_TYPE),
      description: "Kind of captcha the page shows.",
      allowVariable: false,
    },
    {
      path: "twoCaptchaAPIKey",
      type: "string",
      sensitive: true,
      description:
        "2Captcha API key, only as a variable the user fills, e.g. {{TWO_CAPTCHA_API_KEY}}. Never write the key itself.",
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: POPUP_COMMON_DEFAULTS,
  version: "v1.1",
  required: ["captchaType", "twoCaptchaAPIKey"],
  examples: [
    {
      description: "Solve a Turnstile captcha",
      fields: {
        captchaType: "TURNSTILE_CLOUDFLARE",
        twoCaptchaAPIKey: "{{TWO_CAPTCHA_API_KEY}}",
      },
    },
  ],
});

export const BROWSER_ENTRIES: CatalogEntry[] = [
  openUrl,
  openNewTab,
  selectTab,
  closeTab,
  goBack,
  reloadPage,
  click,
  typeText,
  scroll,
  crawlText,
  checkElementExist,
  switchWindow,
  clickExtension,
  uploadFile,
  solveCaptcha,
];
