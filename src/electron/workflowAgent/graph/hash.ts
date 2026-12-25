import { createHash } from "crypto";

// a short code for a value: when the value changes, the code changes
export const hashValue = (value: unknown): string =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16);
