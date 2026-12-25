// list_wallet_extensions, list_node_endpoint_groups, list_available_variables.
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { TOOL_KEYS } from "@/electron/constant";
import { nodeEndpointGroupDB } from "@/electron/database/nodeEndpointGroup";
import { safeStringify } from "@/electron/agentCore/utils";
import type { WorkflowAgentSession } from "@/electron/workflowAgent/session";
import { buildWalletList } from "@/electron/workflowAgent/toolOutput";
import { listAvailableVariables } from "@/electron/workflowAgent/service/listAvailableVariables";
import { loadInstalledExtensions } from "@/electron/workflowAgent/service/dataSources";
import { CatalogChain } from "@/electron/workflowAgent/catalog/types";

const MAX_ENDPOINT_GROUPS = 100;

export const listWalletExtensionsTool = () =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.LIST_WALLET_EXTENSIONS,
    description:
      "Wallet extensions the workflow nodes support, the chains of each, and whether the user has installed it. " +
      "A wallet node whose extension is not installed stays disabled.",
    schema: z.object({}) as any,
    func: async () => {
      const installedExtensions = await loadInstalledExtensions();
      return safeStringify({ wallets: buildWalletList(installedExtensions) });
    },
  });

const groupsSchema = z.object({
  chain: z.nativeEnum(CatalogChain).optional(),
});

export const listNodeEndpointGroupsTool = () =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.LIST_NODE_ENDPOINT_GROUPS,
    description:
      "The user's RPC node endpoint groups. Every on-chain node needs nodeEndpointGroupId of a group with the node's chain. " +
      "Never invent an id: if no group fits, leave the field for the user.",
    schema: groupsSchema as any,
    func: async ({ chain }: z.infer<typeof groupsSchema>) => {
      const [result, err] = await nodeEndpointGroupDB.getListNodeEndpointGroup(
        1,
        MAX_ENDPOINT_GROUPS,
        undefined,
        chain,
      );
      if (err) {
        throw err;
      }
      return safeStringify({
        groups: (result?.data || []).map((group) => ({
          id: group.id,
          name: group.name,
          chain: group.chainType,
          chainId: group.chainId,
          totalNodes: group.totalNodeEndpoint || 0,
        })),
      });
    },
  });

export const listAvailableVariablesTool = (session: WorkflowAgentSession) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.LIST_AVAILABLE_VARIABLES,
    description:
      "Variables that exist when this workflow's run starts (global, the workflow's own, campaign and resource columns, wallet). " +
      "Names only. Outputs of earlier nodes are not listed: they exist after the node that writes them. " +
      "Sensitive ones (seed phrase, private key) are filled into wallet fields by the app: never write them yourself.",
    schema: z.object({}) as any,
    func: async () => {
      const variables = await listAvailableVariables({
        workflowId: session.workflowId,
        campaignId: session.campaignId,
      });
      return safeStringify(variables);
    },
  });
