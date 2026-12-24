import crypto from "crypto";

export const generateWalletPassword = (): string =>
  `Wfa-${crypto.randomBytes(12).toString("base64url")}9a!`;
