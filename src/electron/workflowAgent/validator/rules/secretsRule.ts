// the agent never writes a seed phrase, a private key or a wallet secret variable
import { WALLET_VARIABLE } from "@/electron/constant";
import { hasSecret } from "@/electron/service/secretGuard";
import { getCatalogEntry } from "../../catalog/registry";
import type { WorkflowNode } from "../../graph/schema";
import { findVariableReferences, listNodeStrings } from "../graphUtils";
import { createError, type GraphRule, type RuleFinding } from "../types";
import { ValidationRule } from "../validationRule";

// replaces a secret in the user's message, e.g. [OPENAI_KEY_1]
const REDACTED_PATTERN = /\[[A-Z][A-Z0-9_]*_\d+\]/;
// a pool id or a Sui coin type looks like a private key: "0x5d4b…", "0x5d4b…::coin::COIN"
const HEX_ID_PATTERN = /^(0x)?[0-9a-f]{64}(::\S+)?$/i;
const SENSITIVE_VARIABLES = [
  WALLET_VARIABLE.WALLET_PHRASE,
  WALLET_VARIABLE.WALLET_PRIVATE_KEY,
];

const createSecretError = (
  nodeRef: string | undefined,
  message: string,
): RuleFinding =>
  createError(
    nodeRef,
    message,
    "Never write secrets. The app fills in the wallet fields itself; tell the user to keep keys in their wallet list.",
  );

const checkText = (
  text: string,
  place: string,
  nodeRef?: string,
): RuleFinding[] => {
  if (hasSecret(text) || REDACTED_PATTERN.test(text)) {
    return [createSecretError(nodeRef, `${place} contains a secret`)];
  }
  return [];
};

const checkNode = (node: WorkflowNode): RuleFinding[] => {
  const agentFields = getCatalogEntry(node.type)?.agentFields || [];
  return listNodeStrings(node).flatMap(({ path, value }) => {
    const place = `${node.ref}.${path}`;
    const sensitiveVariable = findVariableReferences(value).find((name) =>
      SENSITIVE_VARIABLES.includes(name),
    );
    if (sensitiveVariable) {
      const message = `${place} contains {{${sensitiveVariable}}}, which would send the secret out`;
      return [createSecretError(node.ref, message)];
    }
    const isAddressField = agentFields.some(
      (field) => field.path === path && field.type === "address",
    );
    if (isAddressField && HEX_ID_PATTERN.test(value)) {
      return [];
    }
    return checkText(value, place, node.ref);
  });
};

export const secretsRule: GraphRule = {
  id: ValidationRule.SECRETS,
  run: ({ summary, variables, sections, nodes }) => [
    ...checkText(summary, "summary"),
    ...variables.flatMap(({ name, description }) =>
      checkText(description, `variables.${name}`),
    ),
    ...sections.flatMap(({ id, title }) => checkText(title, `sections.${id}`)),
    ...nodes.flatMap(checkNode),
  ],
};
