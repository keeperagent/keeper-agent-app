import { EXTENSION, EXTENSION_NAME_SEARCH } from "@/electron/constant";
import { extensionDB } from "@/electron/database/extension";
import type { WorkflowCanvas } from "@/electron/workflowAgent/session";

export const loadInstalledExtensions = async (): Promise<string[]> => {
  const searchNames = Object.values(EXTENSION).map(
    (extensionKey) => EXTENSION_NAME_SEARCH[extensionKey],
  );
  const [foundBySearchName, err] =
    await extensionDB.getListExtensionByName(searchNames);
  if (err) {
    throw err;
  }
  return Object.values(EXTENSION).filter((extensionKey) =>
    Boolean(foundBySearchName?.[EXTENSION_NAME_SEARCH[extensionKey]]),
  );
};

export const parseWorkflowData = (data?: string): WorkflowCanvas => {
  try {
    const parsed = data ? JSON.parse(data) : {};
    return { nodes: parsed?.nodes || [], edges: parsed?.edges || [] };
  } catch {
    return { nodes: [], edges: [] };
  }
};
