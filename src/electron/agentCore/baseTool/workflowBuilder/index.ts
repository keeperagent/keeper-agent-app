import type { WorkflowAgentSession } from "@/electron/workflowAgent/session";
import { getEditorContextTool, getCurrentWorkflowTool } from "./contextTools";
import {
  getReferenceWorkflowTool,
  listReferenceWorkflowsTool,
} from "./referenceTools";
import { getProcessorTool, searchProcessorsTool } from "./catalogTools";
import {
  listAvailableVariablesTool,
  listNodeEndpointGroupsTool,
  listWalletExtensionsTool,
} from "./environmentTools";

export const createWorkflowBuilderReadTools = (
  session: WorkflowAgentSession,
) => [
  getEditorContextTool(session),
  getCurrentWorkflowTool(session),
  listReferenceWorkflowsTool(session),
  getReferenceWorkflowTool(),
  listWalletExtensionsTool(),
  listNodeEndpointGroupsTool(),
  listAvailableVariablesTool(session),
  searchProcessorsTool(),
  getProcessorTool(),
];
