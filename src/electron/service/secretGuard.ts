// Finds and hides wallet secrets in a text. Use this file instead of the
// crypto-key-guard package: it also finds the forms the package misses.
import { BIP39_WORDLIST, redact } from "@keeperagent/crypto-key-guard";

const SEED_PHRASE_TOKEN = "SEED_PHRASE";
const SEED_WORD = `(?<![a-z])(?:${[...BIP39_WORDLIST].join("|")})(?![a-z])`;
const EXTRA_RULES = [
  // 12 to 24 seed words with anything between them: "1. Apple, 2. River"
  {
    token: SEED_PHRASE_TOKEN,
    label: "Seed phrase",
    pattern: new RegExp(`${SEED_WORD}(?:[^a-z]+${SEED_WORD}){11,23}`, "gi"),
  },
  // an EVM key without 0x
  {
    token: "PRIVATE_KEY",
    label: "EVM private key without 0x",
    pattern: /(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])/gi,
  },
];

// "1. Apple, 2. River" → "apple river", the form a wallet import accepts
export const normalizeSeedPhrase = (phrase: string): string =>
  phrase
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();

// "key 0x4c08…" → { text: "key [EVM_KEY_1]", secrets: { "[EVM_KEY_1]" → "0x4c08…" } }
export const redactSecrets = (
  text: string,
): { text: string; secrets: Map<string, string> } => {
  const result = redact(text, { additionalRules: EXTRA_RULES });
  const secrets = new Map<string, string>();
  result.secrets.forEach((value, token) => {
    const isSeedPhrase = token.startsWith(`[${SEED_PHRASE_TOKEN}`);
    secrets.set(token, isSeedPhrase ? normalizeSeedPhrase(value) : value);
  });
  return { text: result.text, secrets };
};

export const hasSecret = (text: string): boolean =>
  redactSecrets(text).secrets.size > 0;
