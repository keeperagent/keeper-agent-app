// Creates the settings that are saved in a node. The agent writes only a few
// fields, and this file adds everything else, as if the user filled in the form:
//   agent writes: { message: "Swap done" }
//   saved node:   { message: "Swap done", sleep: 3, timeout: 10,
//                   onError: "PAUSE_THREAD", botToken: "...", status: "RUN", ... }
import _ from "lodash";
import {
  NODE_TYPE,
  COMPARISION_EXPRESSION,
  NODE_STATUS,
  SELECTOR_TYPE,
  WORKFLOW_TYPE,
} from "@/electron/constant";
import type { ISkipSetting } from "@/electron/type";
import { NODE_ACTION } from "@/electron/simulator/constant";
import { isValuePresent, setValueAtPath } from "../catalog/configPath";
import type { CatalogAdapterContext, CatalogEntry } from "../catalog/types";
import { OnErrorAction, type SkipCondition } from "./schema";

export const ON_ERROR_ACTION: Record<OnErrorAction, NODE_ACTION> = {
  [OnErrorAction.CONTINUE]: NODE_ACTION.CONTINUE_RUN,
  [OnErrorAction.STOP]: NODE_ACTION.TERMINATE_THREAD_AND_MARK_DONE,
  [OnErrorAction.PAUSE]: NODE_ACTION.PAUSE_THREAD,
  [OnErrorAction.RERUN]: NODE_ACTION.RERUN_THREAD,
};

// what the proposal card counts for one node
export type NodeBadge = {
  nodeId: string;
  movesFunds: boolean;
  needsInput: string[]; // config paths the user must fill (node stays INVALID)
  setupIssues: string[]; // e.g. "MetaMask is not installed"
};

export type NodeConfigInput = {
  entry: CatalogEntry;
  name: string;
  fields: Record<string, unknown>; // keyed by field path
  skipWhen?: SkipCondition | null;
  onError?: OnErrorAction;
  needsInput?: string[];
  // the runner follows an error edge only when onError is CONTINUE_RUN (with
  // PAUSE_THREAD the thread waits forever, with RERUN/TERMINATE it ends)
  hasErrorEdge?: boolean;
  // the old config, when an existing node changes its type
  savedConfig?: Record<string, unknown>;
};

export type NodeConfigContext = {
  adapterContext?: CatalogAdapterContext;
  // problems of the user's setup for this type, e.g. wallet extension missing
  getSetupIssues?: (workflowType: WORKFLOW_TYPE) => string[];
};

export type NodeConfigResult = {
  config: Record<string, unknown>;
  needsInput: string[];
  setupIssues: string[];
};

const applyPaths = (
  config: Record<string, unknown>,
  valueByPath: Record<string, unknown>,
): Record<string, unknown> =>
  Object.entries(valueByPath).reduce(
    (currentConfig, [configPath, value]) =>
      setValueAtPath(currentConfig, configPath, value),
    config,
  );

export const toSkipSetting = (skipWhen: SkipCondition) => ({
  isSkip: true,
  leftSide: skipWhen.left,
  condition: skipWhen.operator,
  rightSide: skipWhen.right,
});

// the skip condition a saved node has, or null when it never skips
export const getSkipCondition = (
  config: Record<string, unknown>,
): SkipCondition | null => {
  const skipSetting = config.skipSetting as ISkipSetting | undefined;
  if (!skipSetting?.isSkip) {
    return null;
  }
  return {
    left: skipSetting.leftSide || "",
    operator: (skipSetting.condition ||
      COMPARISION_EXPRESSION.EQUAL) as COMPARISION_EXPRESSION,
    right: skipSetting.rightSide || "",
  };
};

const XPATH_PREFIX = "xpath=";

// a recorded selector is XPath ("xpath=//button[…]"): the node is saved in
// the form's XPath mode, so the user reads and edits it as their own
const toXpathMode = (
  config: Record<string, unknown>,
): Record<string, unknown> => {
  const cssSelector = config.cssSelector;
  if (
    typeof cssSelector !== "string" ||
    !cssSelector.startsWith(XPATH_PREFIX)
  ) {
    return config;
  }
  const converted: Record<string, unknown> = {
    ...config,
    selectorType: SELECTOR_TYPE.XPATH_SELECTOR,
    xPathSelector: cssSelector.slice(XPATH_PREFIX.length),
  };
  delete converted.cssSelector;
  return converted;
};

const finishConfig = (
  entry: CatalogEntry,
  config: Record<string, unknown>,
  missingPaths: string[],
  context: NodeConfigContext,
): NodeConfigResult => {
  const needsInput = _.union(
    missingPaths,
    entry.isConfigComplete(config).missing,
  );
  const setupIssues = context.getSetupIssues?.(entry.type) || [];
  const isReady = needsInput.length === 0 && setupIssues.length === 0;
  const status = isReady ? NODE_STATUS.RUN : NODE_STATUS.INVALID;
  // comments have no status, and a node the user turned off stays off
  const keepStatus =
    entry.nodeType === NODE_TYPE.COMMENT_NODE ||
    config.status === NODE_STATUS.STOP;
  return {
    config: keepStatus ? config : { ...config, status },
    needsInput,
    setupIssues,
  };
};

// Config of a new node
export const buildNodeConfig = async (
  input: NodeConfigInput,
  context: NodeConfigContext,
): Promise<NodeConfigResult> => {
  const { entry } = input;

  // 1. what the form saves with nothing changed
  let config = applyPaths({ ...entry.commonDefaults }, entry.fixedDefaults);

  // 2. the catalog's default values, then what the agent wrote
  const defaults = Object.fromEntries(
    entry.agentFields
      .filter((fieldSpec) => fieldSpec.default !== undefined)
      .map((fieldSpec) => [fieldSpec.path, fieldSpec.default]),
  );
  const values = { ...defaults, ..._.omitBy(input.fields, _.isNil) };
  config = applyPaths(config, values);

  // 3. values only code may write (secrets, resolved addresses, flags)
  const missingPaths = [...(input.needsInput || [])];
  if (entry.adapter) {
    const adapterResult = await entry.adapter(
      values,
      context.adapterContext || {},
      input.savedConfig,
    );
    config = applyPaths(config, adapterResult.config);
    missingPaths.push(...adapterResult.needsInput);
  }

  // 4. the settings every node has
  config = toXpathMode({
    ...config,
    workflowType: entry.type,
    name: input.name,
  });
  if (input.skipWhen) {
    config.skipSetting = toSkipSetting(input.skipWhen);
  }
  if (input.onError) {
    config.onError = ON_ERROR_ACTION[input.onError];
  }
  if (input.hasErrorEdge) {
    config.onError = NODE_ACTION.CONTINUE_RUN;
  }
  return finishConfig(entry, config, missingPaths, context);
};

// Config of an existing node after the agent changed some fields
export const updateNodeConfig = async (
  entry: CatalogEntry,
  savedConfig: Record<string, unknown>,
  fields: Record<string, unknown>,
  context: NodeConfigContext,
): Promise<NodeConfigResult> => {
  // 1. the values the agent wrote
  let config = applyPaths(savedConfig, fields);
  // a new selector sets the mode: "xpath=…" saves as XPath, anything else as CSS
  if (typeof fields.cssSelector === "string") {
    config = toXpathMode({
      ...config,
      selectorType: SELECTOR_TYPE.CSS_SELECTOR,
    });
  }

  // 2. values only code may write
  const missingPaths: string[] = [];
  if (entry.adapter) {
    const agentValues = Object.fromEntries(
      entry.agentFields.map((fieldSpec) => [
        fieldSpec.path,
        _.get(config, fieldSpec.path),
      ]),
    );
    const adapterResult = await entry.adapter(
      agentValues,
      context.adapterContext || {},
      savedConfig,
    );
    const { keepExisting = [] } = adapterResult;
    const isEmpty = (path: string) => !isValuePresent(_.get(config, path));
    // fill empty settings; replace a filled one only with a real value, or when
    // the agent just changed it; never replace one in keepExisting (own bot token)
    const newValues = _.pickBy(
      adapterResult.config as Record<string, unknown>,
      (value, path) =>
        isEmpty(path) ||
        (!keepExisting.includes(path) &&
          (isValuePresent(value) || path in fields)),
    );
    config = applyPaths(config, newValues);
    missingPaths.push(...adapterResult.needsInput.filter(isEmpty));
  }

  return finishConfig(entry, config, missingPaths, context);
};

export const toNodeBadge = (
  nodeId: string,
  entry: CatalogEntry,
  result: NodeConfigResult,
): NodeBadge => ({
  nodeId,
  movesFunds: entry.movesFunds,
  needsInput: result.needsInput,
  setupIssues: result.setupIssues,
});
