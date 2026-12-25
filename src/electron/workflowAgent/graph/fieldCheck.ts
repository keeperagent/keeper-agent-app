// Checks the fields a WorkflowNode sets against its catalog entry: only listed
// agent fields, values of the right type, enum values from the list, and no
// {{variables}} where the runner does not replace them. Used by the WorkflowGraph
// schema and by the validator (SCHEMA). PURE MODULE.
import _ from "lodash";
import type { CatalogEntry, FieldSpec } from "../catalog/types";
import { HIDDEN_VALUE } from "../toolOutput/secretFields";

// variableRef fields hold a bare name: CRAWL_TEXT, not {{CRAWL_TEXT}}
export const VARIABLE_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
// a sensitive field holds exactly one variable, never the secret itself
const SINGLE_VARIABLE_PATTERN = /^\{\{\s*[A-Za-z_][A-Za-z0-9_]*\s*\}\}$/;

const containsVariable = (value: unknown): boolean => {
  const VARIABLE_PATTERN = /\{\{[^}]+\}\}/;
  return VARIABLE_PATTERN.test(JSON.stringify(value));
};

const describeType = (fieldSpec: FieldSpec): string => {
  if (fieldSpec.type === "enum") {
    return `one of ${(fieldSpec.enum || []).join(", ")}`;
  }
  if (fieldSpec.type === "number" || fieldSpec.type === "duration") {
    return "a number";
  }
  if (fieldSpec.type === "boolean") {
    return "true or false";
  }
  if (fieldSpec.type === "list") {
    if (!fieldSpec.itemKeys) {
      return "a list of strings";
    }
    const itemText = `{${fieldSpec.itemKeys.join(", ")}}`;
    return fieldSpec.isNestedList
      ? `a list of lists of ${itemText}`
      : `a list of ${itemText}`;
  }
  if (fieldSpec.type === "variableRef") {
    return "a variable name without braces";
  }
  return "a string";
};

const isItemWithKeys = (item: unknown, itemKeys: string[]): boolean => {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return false;
  }
  return Object.entries(item).every(
    ([itemKey, itemValue]) =>
      itemKeys.includes(itemKey) &&
      ["string", "number", "boolean"].includes(typeof itemValue),
  );
};

const isListOfType = (fieldSpec: FieldSpec, value: unknown): boolean => {
  if (!Array.isArray(value)) {
    return false;
  }
  const itemKeys = fieldSpec.itemKeys;
  if (!itemKeys) {
    return value.every((item) => typeof item === "string");
  }
  if (fieldSpec.isNestedList) {
    return value.every(
      (group) =>
        Array.isArray(group) &&
        group.every((item) => isItemWithKeys(item, itemKeys)),
    );
  }
  return value.every((item) => isItemWithKeys(item, itemKeys));
};

const isValueOfType = (fieldSpec: FieldSpec, value: unknown): boolean => {
  if (
    fieldSpec.allowVariable &&
    typeof value === "string" &&
    containsVariable(value)
  ) {
    return true;
  }
  switch (fieldSpec.type) {
    case "enum":
      return (
        typeof value === "string" && (fieldSpec.enum || []).includes(value)
      );
    case "number":
    case "duration":
      return typeof value === "number" && Number.isFinite(value);
    case "boolean":
      return typeof value === "boolean";
    case "list":
      return isListOfType(fieldSpec, value);
    case "variableRef":
      return typeof value === "string" && VARIABLE_NAME_PATTERN.test(value);
    default:
      return typeof value === "string";
  }
};

// The problem with one field, or null when it is fine
const getFieldProblem = (
  entry: CatalogEntry,
  fieldPath: string,
  value: unknown,
): string | null => {
  const fieldSpec = entry.agentFields.find(({ path }) => path === fieldPath);
  if (!fieldSpec) {
    const allowedPaths = entry.agentFields.map(({ path }) => path).join(", ");
    return `${entry.type} has no field "${fieldPath}"; allowed: ${allowedPaths || "none"}`;
  }
  if (value === undefined || value === null) {
    return null;
  }
  const fieldName = `${entry.type}.${fieldPath}`;
  // writing the placeholder back would overwrite the user's real secret
  if (JSON.stringify(value).includes(HIDDEN_VALUE)) {
    return `${fieldName} contains ${HIDDEN_VALUE}, a secret you cannot see: leave this field unchanged`;
  }
  if (
    fieldSpec.sensitive &&
    value !== "" &&
    !(typeof value === "string" && SINGLE_VARIABLE_PATTERN.test(value))
  ) {
    return `${fieldName} is a secret: write one {{VARIABLE}} the user fills, never the value`;
  }
  if (!fieldSpec.allowVariable && containsVariable(value)) {
    return `${fieldName} cannot contain {{variables}} (the runner does not replace them here); write the value itself`;
  }
  if (!isValueOfType(fieldSpec, value)) {
    return `${fieldName} must be ${describeType(fieldSpec)}`;
  }
  return null;
};

// One readable problem per bad field; empty when all fields are fine.
export const checkAgentFields = (
  entry: CatalogEntry,
  fields: Record<string, unknown>,
): string[] =>
  _.compact(
    Object.entries(fields).map(([fieldPath, value]) =>
      getFieldProblem(entry, fieldPath, value),
    ),
  );
