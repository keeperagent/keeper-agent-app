import _ from "lodash";
import { detectSecret } from "../validator/rules/secretsRule";

export const HIDDEN_VALUE = "<hidden>";

const SECRET_KEY_PATTERN =
  /password|seed|phrase|mnemonic|private_?key|secret|api_?key|bot_?token|chat_?id|encrypt_?key|access_?token|cookie|authorization/i;

export const isSecretKey = (key: string): boolean =>
  SECRET_KEY_PATTERN.test(key);

export const isSecretValue = (value: unknown): boolean =>
  typeof value === "string" &&
  detectSecret(value, { allowHexId: false, isNodeValue: false }) !== null;

// Copies a step's settings, with every secret replaced by <hidden>
export const redactConfig = (config: Record<string, unknown>) =>
  _.cloneDeepWith(config, (value, key) => {
    const isSecret = isSecretValue(value) || isSecretKey(String(key));
    if (value && isSecret) {
      return HIDDEN_VALUE;
    }
    return undefined;
  });
