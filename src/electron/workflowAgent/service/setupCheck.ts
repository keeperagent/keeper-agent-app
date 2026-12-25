import type { WORKFLOW_TYPE } from "@/electron/constant";
import { getCatalogEntry } from "../catalog/registry";
import type { WalletName } from "../catalog/types";

// what a node type needs that the user has not installed: its wallet extension
export const createSetupCheck =
  (installedWallets: WalletName[]) =>
  (workflowType: WORKFLOW_TYPE): string[] => {
    const extension = getCatalogEntry(workflowType)?.needsWalletExtension;
    if (extension && !installedWallets.includes(extension)) {
      return [`${extension} is not installed`];
    }
    return [];
  };
