// get_editor_context and get_current_workflow.
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { TOOL_KEYS, NODE_TYPE } from "@/electron/constant";
import { workflowDB } from "@/electron/database/workflow";
import { workflowGroupDB } from "@/electron/database/workflowGroup";
import { safeStringify } from "@/electron/agentCore/utils";
import type { WorkflowAgentSession } from "@/electron/workflowAgent/session";
import {
  listInstalledWalletKeys,
  summarizeWorkflow,
} from "@/electron/workflowAgent/toolOutput";
import {
  loadInstalledExtensions,
  parseWorkflowData,
} from "@/electron/workflowAgent/service/dataSources";

const loadSessionWorkflow = async (session: WorkflowAgentSession) => {
  if (!session.workflowId) {
    return null;
  }
  const [workflow, err] = await workflowDB.getOneWorkflow(session.workflowId);
  if (err) {
    throw err;
  }
  return workflow;
};

const loadReferenceNames = async (session: WorkflowAgentSession) => {
  const { referenceWorkflowIds, referenceGroupIds } = session;
  const [workflows, workflowsErr] =
    await workflowDB.getListWorkflowById(referenceWorkflowIds);
  if (workflowsErr) {
    throw workflowsErr;
  }

  const groups: { id: number; name: string }[] = [];
  for (const groupId of referenceGroupIds) {
    const [group] = await workflowGroupDB.getOneWorkflowGroup(groupId);
    if (group?.id) {
      groups.push({ id: group.id, name: group.name || "" });
    }
  }

  return {
    workflows: workflows?.map((workflow) => ({
      id: workflow.id,
      name: workflow.name,
    })),
    groups,
  };
};

export const getEditorContextTool = (session: WorkflowAgentSession) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.GET_EDITOR_CONTEXT,
    description:
      "Call first. Returns what this conversation is about: isCanvasEmpty (true: build the whole workflow, false: change the open one), " +
      "the workflow and campaign, the nodes the user selected, the reference workflows they chose and installed wallet extensions.",
    schema: z.object({}) as any,
    func: async () => {
      const workflow = await loadSessionWorkflow(session);
      const canvas = session.getCanvas() || parseWorkflowData(workflow?.data);
      const nodeCount = canvas.nodes.filter(
        (node) => node.type === NODE_TYPE.CUSTOM_NODE,
      ).length;
      const references = await loadReferenceNames(session);
      const installedExtensions = await loadInstalledExtensions();

      return safeStringify({
        isCanvasEmpty: session.isCanvasEmpty,
        workflow: workflow
          ? {
              id: workflow.id,
              name: workflow.name,
              nodeCount,
              groupId: workflow.groupId,
              campaignId: session.campaignId,
            }
          : undefined,
        selectedNodeIds: session.selectedNodeIds,
        references,
        wallets: {
          installed: listInstalledWalletKeys(installedExtensions),
        },
      });
    },
  });

const currentWorkflowSchema = z.object({
  nodeIds: z
    .array(z.string())
    .max(20)
    .optional()
    .describe(
      "Node ids whose full config you need (secrets hidden). Omit for the compact summary only.",
    ),
});

export const getCurrentWorkflowTool = (session: WorkflowAgentSession) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.GET_CURRENT_WORKFLOW,
    description:
      "The open workflow as the editor shows it now (unsaved changes included): nodes with their main fields, edges with " +
      "success/error branches, variables and who defines them, and workflowHash. Patch operations refer to these node ids. " +
      "Nodes with editable=false can be kept, moved or connected, but not changed.",
    schema: currentWorkflowSchema as any,
    func: async ({ nodeIds }: z.infer<typeof currentWorkflowSchema>) => {
      const workflow = await loadSessionWorkflow(session);
      const canvas = session.getCanvas() || parseWorkflowData(workflow?.data);
      if (canvas.nodes.length === 0) {
        return safeStringify({
          error: "The canvas is empty: there are no steps to read yet.",
        });
      }
      const workflowVariables = (workflow?.listVariable || [])
        .map((variable) => variable?.variable)
        .filter((name): name is string => Boolean(name));

      return safeStringify(
        summarizeWorkflow(canvas, { nodeIds, workflowVariables }),
      );
    },
  });
