// Catalog lookup
import type { WORKFLOW_TYPE } from "@/electron/constant";
import type { CatalogEntry } from "./types";
import { CATALOG_ENTRIES } from "./entries";

export const getCatalogEntry = (
  workflowType: WORKFLOW_TYPE,
): CatalogEntry | null =>
  CATALOG_ENTRIES.find((entry) => entry.type === workflowType) || null;
