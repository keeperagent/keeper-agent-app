import type { CatalogEntry } from "../types";
import { LOGIC_ENTRIES } from "./logic";
import { BROWSER_ENTRIES } from "./browser";
import { WALLET_ENTRIES } from "./wallet";
import { ONCHAIN_ENTRIES } from "./onchain";
import { SWAP_ENTRIES } from "./swap";
import { TOKEN_ENTRIES } from "./token";
import { SOCIAL_ENTRIES } from "./social";
import { FLOW_ENTRIES } from "./flow";
import { RECORDS_ENTRIES } from "./records";

export const CATALOG_ENTRIES: CatalogEntry[] = [
  ...LOGIC_ENTRIES,
  ...BROWSER_ENTRIES,
  ...WALLET_ENTRIES,
  ...ONCHAIN_ENTRIES,
  ...SWAP_ENTRIES,
  ...TOKEN_ENTRIES,
  ...SOCIAL_ENTRIES,
  ...FLOW_ENTRIES,
  ...RECORDS_ENTRIES,
];
