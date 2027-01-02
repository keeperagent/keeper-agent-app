/**
 * Encrypted text has two forms:
 * with an encrypt key:      "salt:iv:authTag:ciphertext", e.g. a wallet
 * with the master password: "iv:authTag:ciphertext", e.g. an API key
 * salt is 16 bytes, iv is 12 bytes and authTag is 16 bytes
 */
const ENCRYPTED_TEXT_FORMAT =
  /^(?:[A-Za-z0-9+/]{22}==:)?[A-Za-z0-9+/]{16}:[A-Za-z0-9+/]{22}==:[A-Za-z0-9+/]+={0,2}$/;

export const isEncryptedText = (value: any) =>
  ENCRYPTED_TEXT_FORMAT.test(String(value || ""));
