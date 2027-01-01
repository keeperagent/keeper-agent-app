import crypto from "crypto";
import { isEncryptedText } from "@/electron/encryptedText";
import { encryptKeyCache } from "./encryptKeyCache";
import {
  AUTH_TAG_LENGTH,
  MasterPasswordManager,
  masterPasswordManager,
} from "./masterPassword";

const SECRET_KEY_ITERATIONS = 500_000;
const SALT_LENGTH = 16;

export class EncryptionService {
  private encryptKeyCache = new Map<string, Buffer>();
  private masterPasswordManager: MasterPasswordManager;
  private salt = crypto.randomBytes(SALT_LENGTH).toString("base64");

  constructor(masterPasswordManager: MasterPasswordManager) {
    this.masterPasswordManager = masterPasswordManager;
  }

  /**
   * AES-256-GCM encrypt. Returns "iv:authTag:ciphertext" (base64).
   */
  private encryptWithKey(data: string, encryptKey: Buffer): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", encryptKey, iv);
    const encrypted = Buffer.concat([
      cipher.update(data, "utf8"),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return [
      iv.toString("base64"),
      authTag.toString("base64"),
      encrypted.toString("base64"),
    ].join(":");
  }

  /**
   * AES-256-GCM decrypt. Input format: "iv:authTag:ciphertext" (base64).
   * Returns empty string on failure.
   */
  private decryptWithKey(data: string, encryptKey: Buffer): string {
    try {
      const [ivB64, authTagB64, ciphertextB64] = data.split(":");
      if (!ivB64 || !authTagB64 || !ciphertextB64) {
        return "";
      }

      const iv = Buffer.from(ivB64, "base64");
      const authTag = Buffer.from(authTagB64, "base64");
      const ciphertext = Buffer.from(ciphertextB64, "base64");

      const decipher = crypto.createDecipheriv("aes-256-gcm", encryptKey, iv, {
        authTagLength: AUTH_TAG_LENGTH,
      });
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);
      return decrypted.toString("utf8");
    } catch {
      return "";
    }
  }

  /**
   * Derive a 256-bit key from a secret string using PBKDF2.
   * Results are cached in memory for performance.
   */
  private deriveEncryptKey(secret: string, salt: string): Buffer {
    const cacheKey = crypto
      .createHash("sha256")
      .update(`${salt}:${secret}`)
      .digest("hex");
    const cached = this.encryptKeyCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const encryptKey = crypto.pbkdf2Sync(
      secret,
      salt,
      SECRET_KEY_ITERATIONS,
      32,
      "sha256",
    );
    this.encryptKeyCache.set(cacheKey, encryptKey);
    return encryptKey;
  }

  clearCachedKeys(): void {
    this.encryptKeyCache.forEach((encryptKey) => encryptKey.fill(0));
    this.encryptKeyCache.clear();
  }

  /**
   * Which key is used:
   * encryptData(text): the master password, e.g. API keys, database export
   * encryptData(text, secret): the secret, e.g. the encrypt key of a wallet.
   *   Returns "salt:iv:authTag:ciphertext", the salt is needed to open it again
   * Throws an error when the app is locked, so an empty value is never saved.
   */
  encryptData(data: any, secret?: string): string {
    if (secret) {
      const secretKey = this.deriveEncryptKey(secret, this.salt);
      return `${this.salt}:${this.encryptWithKey(String(data), secretKey)}`;
    }

    const encryptKey = this.masterPasswordManager.getMasterPassword();
    if (!encryptKey) {
      throw new Error("App is locked, unlock it to save this");
    }
    return this.encryptWithKey(String(data), encryptKey);
  }

  /**
   * Use the same key as in encryptData:
   * decryptData(text): the master password
   * decryptData(text, secret): the secret
   * Returns "" when the key is wrong or the app is locked.
   */
  decryptData(data: any, secret?: string): string {
    try {
      if (secret) {
        const [salt, ...listPart] = String(data).split(":");
        if (listPart.length !== 3) {
          return ""; // not "salt:iv:authTag:ciphertext"
        }
        const secretKey = this.deriveEncryptKey(secret, salt);
        return this.decryptWithKey(listPart.join(":"), secretKey);
      }

      const encryptKey = this.masterPasswordManager.getMasterPassword();
      if (!encryptKey) {
        return "";
      }
      return this.decryptWithKey(String(data), encryptKey);
    } catch {
      return "";
    }
  }
}

export const CANNOT_DECRYPT_ERROR = "Can't decrypt with this key";

/**
 * Check if the key could open an item. A failed decrypt gives an empty value.
 * isLocked: at least one value could not be opened, e.g. wrong key
 * isOpened: at least one value was opened, so the key is right for it
 */
export const checkDecryptResult = (
  originalItem: any,
  decryptedItem: any,
  listField: string[],
) => {
  const isLocked = listField.some(
    (field) => Boolean(originalItem[field]) && !decryptedItem[field],
  );
  const isOpened = listField.some(
    (field) =>
      Boolean(decryptedItem[field]) &&
      decryptedItem[field] !== originalItem[field],
  );
  return { isLocked, isOpened };
};

export const encryptionService = new EncryptionService(masterPasswordManager);

export const clearKeysInMemory = () => {
  masterPasswordManager.clearMasterPassword();
  encryptionService.clearCachedKeys();
  encryptKeyCache.clear();
};

/**
 * Decrypt an item to show it in a list. If the key can't open it, return the item
 * as it is. An empty value here could be saved later and delete the real one.
 */
export const unlockItem = <Item extends object>(
  item: Item,
  listField: string[],
  encryptKey: string,
): Item => {
  const result: any = { ...item, isEncrypted: false };

  for (const field of listField) {
    if (isEncryptedText(result[field])) {
      const value = encryptionService.decryptData(result[field], encryptKey);
      if (!value) {
        return item;
      }
      result[field] = value;
    }
  }

  return result;
};
