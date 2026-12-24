import _ from "lodash";
import type { CatalogEntry, ConfigCompleteness, FieldSpec } from "./types";
import { NODE_TYPE, SELECTOR_TYPE } from "@/electron/constant";
import { isValuePresent } from "./configPath";

// a config key, or a path inside one: "variable", "transactionConfig.gasLimit"
type ConfigPath<TConfig> =
  | (keyof TConfig & string)
  | `${keyof TConfig & string}.${string}`;

type EntryInput<TConfig> = Omit<
  CatalogEntry,
  "isConfigComplete" | "fixedDefaults" | "nodeType"
> & {
  fixedDefaults: Partial<Record<ConfigPath<TConfig>, unknown>>;
  isConfigComplete?: CatalogEntry["isConfigComplete"];
  nodeType?: CatalogEntry["nodeType"]; // default CUSTOM_NODE
};

export const VARIABLE_NAME_RULE =
  "UPPER_SNAKE_CASE name without braces; later nodes read it as {{NAME}}";

// the field that names the variable a node writes its result to
export const outputVariableField = (
  defaultName: string,
  meaning: string,
  path = "variable",
): FieldSpec => ({
  path,
  type: "variableRef",
  default: defaultName,
  description: `Variable that receives ${meaning}. ${VARIABLE_NAME_RULE}`,
  allowVariable: false,
});

// Finds the required fields that are still empty. Used for every node type:
//   { ok: false, missing: ["variable"] }
export const checkRequiredFields = (
  config: Record<string, unknown>,
  required: string[],
): ConfigCompleteness => {
  // a node in XPath mode keeps its selector in xPathSelector
  const isXpathMode = config.selectorType === SELECTOR_TYPE.XPATH_SELECTOR;
  const missing = required
    .map((requiredPath) =>
      isXpathMode && requiredPath === "cssSelector"
        ? "xPathSelector"
        : requiredPath,
    )
    .filter((requiredPath) => !isValuePresent(_.get(config, requiredPath)));
  return { ok: missing.length === 0, missing };
};

// Usage: defineCatalogEntry<IClickNodeConfig>({ ... })
export const defineCatalogEntry = <TConfig>(
  entryInput: EntryInput<TConfig>,
): CatalogEntry => ({
  ...entryInput,
  nodeType: entryInput.nodeType || NODE_TYPE.CUSTOM_NODE,
  fixedDefaults: entryInput.fixedDefaults,
  isConfigComplete:
    entryInput.isConfigComplete ||
    ((config) => checkRequiredFields(config, entryInput.required)),
});
