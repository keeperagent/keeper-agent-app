import crypto from "crypto";
import { MasterPasswordManager, masterPasswordManager } from "./masterPassword";

const SECRET_KEY_ITERATIONS = 500_000;
const SECRET_KEY_SALT = "keeper-agent-encrypt";

export class EncryptionService {
  private encryptKeyCache = new Map<string, Buffer>();
  private masterPasswordManager: MasterPasswordManager;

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

      const decipher = crypto.createDecipheriv("aes-256-gcm", encryptKey, iv);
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
  private deriveEncryptKey(secret: string): Buffer {
    const cacheKey = crypto.createHash("sha256").update(secret).digest("hex");
    const cached = this.encryptKeyCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const encryptKey = crypto.pbkdf2Sync(
      secret,
      SECRET_KEY_SALT,
      SECRET_KEY_ITERATIONS,
      32,
      "sha256",
    );
    this.encryptKeyCache.set(cacheKey, encryptKey);
    return encryptKey;
  }

  /**
   * Encrypt data using master password or a provided secret.
   */
  encryptData(data: any, secret?: string): string {
    try {
      const encryptKey = secret
        ? this.deriveEncryptKey(secret)
        : this.masterPasswordManager.getMasterPassword();
      if (!encryptKey) {
        return "";
      }
      return this.encryptWithKey(String(data), encryptKey);
    } catch {
      return "";
    }
  }

  /**
   * Decrypt data using master password or a provided secret.
   */
  decryptData(data: any, secret?: string): string {
    try {
      const encryptKey = secret
        ? this.deriveEncryptKey(secret)
        : this.masterPasswordManager.getMasterPassword();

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

// encrypted text is always "iv:authTag:ciphertext", iv is 12 bytes and authTag is 16 bytes
const ENCRYPTED_TEXT_FORMAT =
  /^[A-Za-z0-9+/]{16}:[A-Za-z0-9+/]{22}==:[A-Za-z0-9+/]+={0,2}$/;

export const isEncryptedText = (value: any) =>
  ENCRYPTED_TEXT_FORMAT.test(String(value || ""));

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
