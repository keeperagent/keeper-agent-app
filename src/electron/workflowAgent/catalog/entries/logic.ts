import _ from "lodash";
import {
  NODE_TYPE,
  COMPARISION_EXPRESSION,
  HTTP_METHOD,
  MATH_EQUATION,
  RANDOM_OPTION,
  SET_ATTRIBUTE_MODE,
  WORKFLOW_TYPE,
  DEFAULT_EXECUTE_CODE_VARIABLE,
} from "@/electron/constant";
import {
  NODE_ACTION,
  DEFAULT_TIMEOUT,
  DEFAULT_EXTENSION_TIMEOUT,
} from "@/electron/simulator/constant";
import { DEFAULT_SLEEP_TIME } from "@/config/constant";
import { RUN_AGENT_OUTPUT_FORMAT } from "@/electron/type";
import type {
  ICalculateNodeConfig,
  ICheckConditionNodeConfig,
  ICheckpointNodeConfig,
  IExecuteCodeNodeConfig,
  IGetRandomValueNodeConfig,
  IHttpRequestNodeConfig,
  IRandomOnOffNodeConfig,
  IRunAgentNodeConfig,
  ISendTelegramNodeConfig,
  ISetAttributeNodeConfig,
} from "@/electron/type";
import {
  defineCatalogEntry,
  checkRequiredFields,
  VARIABLE_NAME_RULE,
  outputVariableField,
} from "../defineEntry";
import { isValuePresent } from "../configPath";
import { CatalogCategory, type CatalogEntry } from "../types";
import { DEFAULT_ACTIONS, FIXED_ACTIONS } from "./common";

const FORM_DEFAULT_TIMEOUT = DEFAULT_TIMEOUT / 1000;

const VARIABLE_IN_CODE_RULE =
  "Workflow variables are plain JavaScript variables here (write TOKEN_BALANCE, not {{TOKEN_BALANCE}}); the code must `return` the result";

const checkCondition = defineCatalogEntry<ICheckConditionNodeConfig>({
  type: WORKFLOW_TYPE.CHECK_CONDITION,
  title: "Check a condition (true → success edge, false → error edge)",
  category: CatalogCategory.LOGIC,
  when: "Branch on a value: compare two values; true follows the success edge, false follows the error edge.",
  notWhen:
    "Not for checking a page element (use CHECK_ELEMENT_EXIST) and not for math (use CALCULATE).",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "leftSide",
      type: "string",
      description: "Left value, usually a variable like {{TOKEN_BALANCE}}.",
      allowVariable: true,
    },
    {
      path: "condition",
      type: "enum",
      enum: Object.values(COMPARISION_EXPRESSION),
      description:
        'LARGER and SMALLER compare as numbers; EQUAL and NOT_EQUAL compare as exact text ("1.0" is not equal to "1").',
      allowVariable: false,
    },
    {
      path: "rightSide",
      type: "string",
      default: "",
      description:
        "Right value: a literal or a variable. Empty string allowed.",
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: { sleep: DEFAULT_SLEEP_TIME, retry: 0 },
  version: "v1.1",
  required: ["leftSide", "condition"],
  examples: [
    {
      description: "Continue only when the balance is above 0.01",
      fields: {
        leftSide: "{{TOKEN_BALANCE}}",
        condition: "LARGER",
        rightSide: "0.01",
      },
    },
  ],
});

const calculate = defineCatalogEntry<ICalculateNodeConfig>({
  type: WORKFLOW_TYPE.CALCULATE,
  title: "Calculate (add, subtract, multiply, divide two values)",
  category: CatalogCategory.DATA,
  when: "Do one arithmetic step on two numbers or variables and store the result in a variable.",
  notWhen:
    "Not for comparisons (use CHECK_CONDITION); chain several CALCULATE nodes for longer formulas.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "leftSideEquation",
      type: "string",
      description:
        "First operand: a number or a variable such as {{TOKEN_BALANCE}}.",
      allowVariable: true,
    },
    {
      path: "equation",
      type: "enum",
      enum: Object.values(MATH_EQUATION),
      description:
        "Operation. The values are spelled SUBSTRACT and DEVIDE in the app.",
      allowVariable: false,
    },
    {
      path: "rightSideEquation",
      type: "string",
      description:
        "Second operand: a number or a variable. Dividing by 0 fails the node.",
      allowVariable: true,
    },
    outputVariableField("CALCULATED_VALUE", "the result (as text)"),
    {
      path: "decimal",
      type: "number",
      unit: "decimal places (0 = whole number); omit to keep full precision",
      description: "Rounds the result to this many decimal places.",
      allowVariable: false,
    },
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: { sleep: DEFAULT_SLEEP_TIME, retry: 0 },
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "number (as text)",
    description: "Result of the operation",
  },
  required: ["leftSideEquation", "equation", "rightSideEquation", "variable"],
  examples: [
    {
      description: "Keep 10% of the balance for gas: amount = balance × 0.9",
      fields: {
        leftSideEquation: "{{TOKEN_BALANCE}}",
        equation: "MULTIPLY",
        rightSideEquation: "0.9",
        variable: "SWAP_AMOUNT",
        decimal: 6,
      },
    },
  ],
});

const isRandomValueComplete = (config: Record<string, unknown>) => {
  const baseResult = checkRequiredFields(config, ["variable", "type"]);
  const missing = [...baseResult.missing];
  if (config.type === RANDOM_OPTION.RANDOM_NUMBER) {
    ["min", "max"].forEach((fieldPath) => {
      if (!isValuePresent(_.get(config, fieldPath))) {
        missing.push(fieldPath);
      }
    });
  } else if (config.type === RANDOM_OPTION.RANDOM_VALUE) {
    const listValue = (config.listValue as unknown[]) || [];
    const hasValues =
      listValue.length > 0 &&
      listValue.every((listItem) => isValuePresent(listItem));
    if (!hasValues) {
      missing.push("listValue");
    }
  }
  return { ok: missing.length === 0, missing };
};

const getRandomValue = defineCatalogEntry<IGetRandomValueNodeConfig>({
  type: WORKFLOW_TYPE.GET_RANDOM_VALUE,
  title: "Random value (number in a range, or one item from a list)",
  category: CatalogCategory.DATA,
  when: "Pick a random number between min and max, or a random item from a list, and store it in a variable.",
  notWhen: "Not for skipping profiles at random (use RANDOM_ON_OFF).",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "type",
      type: "enum",
      enum: Object.values(RANDOM_OPTION),
      description:
        "RANDOM_NUMBER uses min/max/decimal; RANDOM_VALUE uses listValue.",
      allowVariable: false,
    },
    {
      path: "min",
      type: "number",
      unit: "same unit as the value you need (e.g. token amount)",
      description: "Lower bound (RANDOM_NUMBER only).",
      allowVariable: false,
    },
    {
      path: "max",
      type: "number",
      unit: "same unit as min",
      description: "Upper bound (RANDOM_NUMBER only). Must be ≥ min.",
      allowVariable: false,
    },
    {
      path: "decimal",
      type: "number",
      unit: "decimal places",
      default: 0,
      description: "Decimal places of the random number (RANDOM_NUMBER only).",
      allowVariable: false,
    },
    {
      path: "listValue",
      type: "list",
      description:
        "Text items to choose from (RANDOM_VALUE only). Every item must be non-empty.",
      allowVariable: true,
    },
    outputVariableField("RANDOM_VALUE", "the random number or item"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: { sleep: DEFAULT_SLEEP_TIME, retry: 0 },
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "number or text",
    description: "The random value",
  },
  required: ["type", "variable"],
  isConfigComplete: isRandomValueComplete,
  examples: [
    {
      description: "Random swap amount between 0.001 and 0.003",
      fields: {
        type: "RANDOM_NUMBER",
        min: 0.001,
        max: 0.003,
        decimal: 4,
        variable: "SWAP_AMOUNT",
      },
    },
    {
      description: "Pick one greeting at random",
      fields: {
        type: "RANDOM_VALUE",
        listValue: ["gm", "hello"],
        variable: "GREETING",
      },
    },
  ],
});

const randomOnOff = defineCatalogEntry<IRandomOnOffNodeConfig>({
  type: WORKFLOW_TYPE.RANDOM_ON_OFF,
  title: "Randomly let a share of profiles continue",
  category: CatalogCategory.LOGIC,
  when: "Only a percentage of profiles should continue (e.g. 30% do the extra task); the others stop and are marked done.",
  notWhen: "Not for a random number or item (use GET_RANDOM_VALUE).",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "truePercentage",
      type: "number",
      unit: "percent of profiles that continue (30 = 30%)",
      description:
        "Share of profiles that continue; the rest stop here and are marked done.",
      allowVariable: false,
    },
  ],
  // The form forces these actions: a profile that is "off" is terminated and marked done.
  fixedDefaults: {
    onSuccess: NODE_ACTION.CONTINUE_RUN,
    onError: NODE_ACTION.TERMINATE_THREAD_AND_MARK_DONE,
    maxConcurrency: 0,
  },
  commonDefaults: { sleep: DEFAULT_SLEEP_TIME, retry: 0 },
  version: "v1.1",
  required: ["truePercentage"],
  examples: [
    {
      description: "Let 30% of profiles continue",
      fields: { truePercentage: 30 },
    },
  ],
});

const checkpoint = defineCatalogEntry<ICheckpointNodeConfig>({
  type: WORKFLOW_TYPE.CHECKPOINT,
  title: "Checkpoint: save a value into the workflow's own variables",
  category: CatalogCategory.DATA,
  when: "Remember a value across runs (e.g. last processed id): it is written into the saved workflow's variables.",
  notWhen:
    "Not for values used only in this run (use SET_ATTRIBUTE): this changes the saved workflow.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "variableName",
      type: "variableRef",
      description: `Name of an EXISTING workflow variable to overwrite. ${VARIABLE_NAME_RULE}`,
      allowVariable: false,
    },
    {
      path: "value",
      type: "string",
      default: "",
      description:
        "Value to write; may contain variables such as {{LAST_TX_HASH}}.",
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: {
    sleep: DEFAULT_SLEEP_TIME,
    timeout: FORM_DEFAULT_TIMEOUT,
    retry: 0,
  },
  version: "v1.0",
  outputVariable: {
    field: "variableName",
    type: "text",
    description: "The value written",
  },
  required: ["variableName"],
  examples: [
    {
      description: "Remember the last transaction hash",
      fields: { variableName: "LAST_TX_HASH", value: "{{TX_HASH}}" },
    },
  ],
});

const setAttribute = defineCatalogEntry<ISetAttributeNodeConfig>({
  type: WORKFLOW_TYPE.SET_ATTRIBUTE,
  title: "Set a variable to a value",
  category: CatalogCategory.DATA,
  when: "Store a fixed value or a combination of variables in a variable for later nodes.",
  notWhen:
    "Not for math (use CALCULATE) and not to persist across runs (use CHECKPOINT).",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    outputVariableField("", "the value"),
    {
      path: "value",
      type: "string",
      default: "",
      description:
        'Value to store; may combine variables, e.g. "{{AMOUNT}} {{TOKEN}}".',
      allowVariable: true,
    },
  ],
  fixedDefaults: { mode: SET_ATTRIBUTE_MODE.BASIC, maxConcurrency: 0 },
  commonDefaults: { sleep: DEFAULT_SLEEP_TIME, retry: 0 },
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "text",
    description: "The stored value",
  },
  required: ["variable"],
  examples: [
    {
      description: "Store the swap amount",
      fields: { variable: "SWAP_AMOUNT", value: "0.01" },
    },
  ],
});

const comment = defineCatalogEntry<{ content?: string }>({
  type: WORKFLOW_TYPE.COMMENT,
  nodeType: NODE_TYPE.COMMENT_NODE,
  title: "Comment (a note on the canvas, never runs)",
  category: CatalogCategory.LOGIC,
  when: 'Label a section of the workflow ("1. Connect wallet") so the user can read it.',
  notWhen: "Never connect edges to a comment; it is not a step.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "content",
      type: "string",
      description: "Short note shown on the canvas.",
      allowVariable: false,
    },
  ],
  fixedDefaults: {},
  commonDefaults: { sleep: 0 },
  version: "v1.1",
  required: ["content"],
  examples: [
    { description: "Section label", fields: { content: "1. Connect wallet" } },
  ],
});

const DEFAULT_HTTP_HEADERS = [
  { key: "Accept", value: "application/json" },
  {
    key: "User-Agent",
    value:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
  },
];

const httpRequest = defineCatalogEntry<IHttpRequestNodeConfig>({
  type: WORKFLOW_TYPE.HTTP_REQUEST,
  title: "HTTP request (call an API, store the JSON response)",
  category: CatalogCategory.DATA,
  when: "Call a web API and store its response (JSON text) in a variable.",
  notWhen:
    "A failed request does NOT fail the node (the variable becomes empty): check it with CHECK_CONDITION.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "url",
      type: "string",
      description:
        "Full https URL; may contain variables. Use only URLs the user gave or a known public API.",
      allowVariable: true,
    },
    {
      path: "method",
      type: "enum",
      enum: Object.values(HTTP_METHOD),
      default: HTTP_METHOD.GET,
      description: "HTTP method.",
      allowVariable: false,
    },
    {
      path: "headers",
      type: "list",
      itemKeys: ["key", "value"],
      default: DEFAULT_HTTP_HEADERS,
      description:
        'List of {key, value}. Secrets (API keys) only as variables, e.g. {key: "Authorization", value: "Bearer {{API_KEY}}"}.',
      allowVariable: true,
    },
    {
      path: "params",
      type: "list",
      itemKeys: ["key", "value"],
      default: [],
      description: "Query parameters as a list of {key, value}.",
      allowVariable: true,
    },
    {
      path: "requestBody",
      type: "string",
      default: "",
      description: "JSON body as text for POST/PUT; may contain variables.",
      allowVariable: true,
    },
    outputVariableField("API_RESPONSE", "the response body as JSON text"),
  ],
  fixedDefaults: {
    ...DEFAULT_ACTIONS,
    extractResponseCode: "",
    maxConcurrency: 0,
  },
  commonDefaults: {
    sleep: DEFAULT_SLEEP_TIME,
    timeout: FORM_DEFAULT_TIMEOUT,
    retry: 0,
  },
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "JSON text",
    description: "Response body",
  },
  required: ["url", "method", "variable"],
  examples: [
    {
      description: "Get the ETH price from a public API",
      fields: {
        url: "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd",
        method: "GET",
        variable: "ETH_PRICE_RESPONSE",
      },
    },
  ],
});

const executeCode = defineCatalogEntry<IExecuteCodeNodeConfig>({
  type: WORKFLOW_TYPE.EXECUTE_CODE,
  title: "Run JavaScript in a sandbox (no browser, no network)",
  category: CatalogCategory.DATA,
  when: "Transform values that no other node can (parse JSON, format text) and store the result in a variable.",
  notWhen:
    "Not for anything another node does (math, compare, HTTP); the sandbox has no network and no page access.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "code",
      type: "string",
      description: `Body of a JavaScript function. ${VARIABLE_IN_CODE_RULE}. Example: return JSON.parse(API_RESPONSE).ethereum.usd;`,
      allowVariable: false,
    },
    outputVariableField(DEFAULT_EXECUTE_CODE_VARIABLE, "the returned value"),
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS, useBrowser: false },
  commonDefaults: {
    sleep: DEFAULT_SLEEP_TIME,
    timeout: FORM_DEFAULT_TIMEOUT,
    retry: 0,
  },
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "returned value",
    description: "What the code returns",
  },
  required: ["code", "variable"],
  examples: [
    {
      description: "Extract the USD price from an API response",
      fields: {
        code: "return JSON.parse(ETH_PRICE_RESPONSE).ethereum.usd;",
        variable: "ETH_PRICE",
      },
    },
  ],
});

const isTelegramComplete = (config: Record<string, unknown>) => {
  return checkRequiredFields(config, ["message", "botToken", "chatId"]);
};

const sendTelegram = defineCatalogEntry<ISendTelegramNodeConfig>({
  type: WORKFLOW_TYPE.SEND_TELEGRAM,
  title: "Send a Telegram message",
  category: CatalogCategory.SOCIAL,
  when: "Notify the user on Telegram (e.g. a result or an alert); uses the bot from Settings.",
  notWhen:
    "Not for error alerts on one node (each node has an 'alert on error' option the user can turn on).",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "message",
      type: "string",
      description:
        "Message text; may contain variables such as {{TX_HASH}}. HTML tags <b>, <i> allowed.",
      allowVariable: true,
    },
    {
      path: "imageGIF",
      type: "string",
      description: "Optional URL of a GIF to attach.",
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: {
    sleep: DEFAULT_SLEEP_TIME,
    timeout: FORM_DEFAULT_TIMEOUT,
    retry: 0,
  },
  version: "v1.1",
  required: ["message"],
  // botToken and chatId are secrets from Settings: never written by the model.
  // The adapter copies them from the context (the main process reads preferences).
  adapter: async (_fields, context) => {
    const { botToken = "", chatId = "" } = context.telegramSettings || {};
    const needsInput: string[] = [];
    if (!isValuePresent(botToken)) {
      needsInput.push("botToken");
    }
    if (!isValuePresent(chatId)) {
      needsInput.push("chatId");
    }
    return {
      config: {
        botToken,
        chatId,
      },
      needsInput,
      keepExisting: ["botToken", "chatId"],
    };
  },
  isConfigComplete: isTelegramComplete,
  examples: [
    {
      description: "Report the result",
      fields: { message: "Swap done: {{TX_HASH}}" },
    },
  ],
});

const runAgent = defineCatalogEntry<IRunAgentNodeConfig>({
  type: WORKFLOW_TYPE.RUN_AGENT,
  title: "Run an AI agent profile with a prompt",
  category: CatalogCategory.AGENT,
  when: "Ask one of the user's agent profiles to write or decide something (e.g. a tweet text) and store its answer.",
  notWhen:
    "Not for fixed text (use SET_ATTRIBUTE) or simple rules (use CHECK_CONDITION); it is slow and costs tokens.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "agentProfileId",
      type: "number",
      unit: "id of an existing agent profile (Agent Hub)",
      description:
        "Which agent profile answers. Never invent an id: use one from the context, else leave it for the user.",
      allowVariable: false,
    },
    {
      path: "promptTemplate",
      type: "string",
      description:
        "Prompt for the agent; may contain variables such as {{TOKEN_NAME}}.",
      allowVariable: true,
    },
    {
      path: "outputFormat",
      type: "enum",
      enum: Object.values(RUN_AGENT_OUTPUT_FORMAT),
      default: RUN_AGENT_OUTPUT_FORMAT.TEXT,
      description: "text stores the answer as text; json parses it as JSON.",
      allowVariable: false,
    },
    outputVariableField("AGENT_OUTPUT", "the agent's answer"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: {
    sleep: DEFAULT_SLEEP_TIME,
    timeout: (DEFAULT_EXTENSION_TIMEOUT * 4) / 1000,
    retry: 0,
  },
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "text or JSON",
    description: "The agent's answer",
  },
  required: ["agentProfileId", "promptTemplate", "variable"],
  examples: [
    {
      description: "Write a short tweet about a token",
      // agentProfileId comes from the context, never from an example
      fields: {
        promptTemplate: "Write one short tweet about {{TOKEN_NAME}}.",
        outputFormat: "text",
        variable: "TWEET_TEXT",
      },
    },
  ],
});

export const LOGIC_ENTRIES: CatalogEntry[] = [
  checkCondition,
  calculate,
  getRandomValue,
  randomOnOff,
  checkpoint,
  setAttribute,
  comment,
  httpRequest,
  executeCode,
  sendTelegram,
  runAgent,
];
