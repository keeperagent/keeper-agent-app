// Names of every variable a node sets: outputVariable plus extraOutputs.
import _ from "lodash";
import type { CatalogEntry, CatalogExtraOutput } from "./types";

// "BALANCE" → ["BALANCE"]
// [{ variable: "A", value: 1 }, { variable: "B", value: 2 }] → ["A", "B"]
const toVariableNames = (value: unknown): string[] => {
  if (typeof value === "string") {
    return value ? [value] : [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => toVariableNames(item));
  }
  if (value && typeof value === "object") {
    return toVariableNames((value as { variable?: unknown }).variable);
  }
  return [];
};

// getValue reads a field from wherever the node lives (agent fields or saved config)
export const listOutputVariableNames = (
  entry: CatalogEntry,
  getValue: (fieldPath: string) => unknown,
): string[] => {
  const outputs: CatalogExtraOutput[] = _.compact([
    entry.outputVariable,
    ...(entry.extraOutputs || []),
  ]);
  // the name is in a config field, or always the same (IS_WALLET_EXIST)
  const names = outputs.flatMap(({ field, name }) =>
    toVariableNames(field ? getValue(field) : name),
  );
  return _.uniq(names);
};
