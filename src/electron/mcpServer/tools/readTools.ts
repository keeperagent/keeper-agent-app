import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  searchCampaignsTool,
  searchWorkflowsTool,
  checkWorkflowStatusTool,
  getTokenPriceTool,
  getSolanaTokenBalanceTool,
  getEvmTokenBalanceTool,
} from "@/electron/agentCore/baseTool";
import { listAgentSchedulesTool } from "@/electron/agentCore/baseTool/scheduler";
import { ToolContext } from "@/electron/agentCore/toolContext";
import { encryptKeyCache } from "@/electron/service/encryptKeyCache";
import { registerAgentTaskReadTools } from "./agentTaskTools";

const wrapText = (text: string) => ({
  content: [{ type: "text" as const, text }],
});

const ENCRYPT_KEY_NOTE =
  "If an encrypt key is missing or wrong, tell the user to enter it in the Keeper Agent app. Never ask for it in the chat.";

// An outside agent never sees the encrypt key, so it can't leak it. The app uses the key
// that the user entered for this campaign in the last 30 minutes
const getSavedEncryptKey = (campaignId?: number): string | undefined => {
  if (!campaignId) {
    return undefined;
  }
  const cacheKey = encryptKeyCache.getCacheKey(campaignId);
  return encryptKeyCache.get(cacheKey) || undefined;
};

const registerReadTools = (server: McpServer) => {
  const searchCampaignsInstance = searchCampaignsTool();
  server.registerTool(
    "search_campaigns",
    {
      description: searchCampaignsInstance.description,
      inputSchema: searchCampaignsInstance.schema.shape as any,
    },
    async (args: any) =>
      wrapText((await searchCampaignsInstance.invoke(args)).toString()),
  );

  const searchWorkflowsInstance = searchWorkflowsTool();
  server.registerTool(
    "search_workflows",
    {
      description: searchWorkflowsInstance.description,
      inputSchema: searchWorkflowsInstance.schema.shape as any,
    },
    async (args: any) =>
      wrapText((await searchWorkflowsInstance.invoke(args)).toString()),
  );

  const checkWorkflowStatusInstance = checkWorkflowStatusTool();
  server.registerTool(
    "check_workflow_status",
    {
      description: checkWorkflowStatusInstance.description,
      inputSchema: checkWorkflowStatusInstance.schema.shape as any,
    },
    async (args: any) =>
      wrapText((await checkWorkflowStatusInstance.invoke(args)).toString()),
  );

  const listAgentSchedulesInstance = listAgentSchedulesTool();
  server.registerTool(
    "list_agent_schedules",
    {
      description: listAgentSchedulesInstance.description,
      inputSchema: listAgentSchedulesInstance.schema.shape as any,
    },
    async (args: any) =>
      wrapText((await listAgentSchedulesInstance.invoke(args)).toString()),
  );

  const getTokenPriceInstance = getTokenPriceTool();
  server.registerTool(
    "get_token_price",
    {
      description: getTokenPriceInstance.description,
      inputSchema: getTokenPriceInstance.schema.shape as any,
    },
    async (args: any) =>
      wrapText((await getTokenPriceInstance.invoke(args)).toString()),
  );

  server.registerTool(
    "get_solana_token_balance",
    {
      description:
        "Get SOL or SPL token balance for any Solana wallet address. Provide walletAddresses to query any wallet directly — no campaignId or nodeEndpointGroupId needed. Read-only, no confirmation needed. " +
        ENCRYPT_KEY_NOTE,
      inputSchema: {
        walletAddresses: z
          .array(z.string())
          .optional()
          .describe("Solana wallet addresses to query"),
        tokenAddress: z
          .string()
          .optional()
          .describe(
            "SPL mint address, 'SOL' or omit for native SOL balance, 'WSOL' for wrapped SOL",
          ),
        campaignId: z
          .number()
          .optional()
          .describe(
            "Campaign ID (only needed when walletAddresses is omitted)",
          ),
        nodeEndpointGroupId: z
          .number()
          .optional()
          .describe(
            "Node endpoint group ID (auto-detected from DB when omitted)",
          ),
        isAllWallet: z
          .boolean()
          .optional()
          .describe("Use all wallets in campaign (default true)"),
        listCampaignProfileId: z
          .array(z.number())
          .optional()
          .describe(
            "Specific profile IDs to check (when isAllWallet is false)",
          ),
      } as any,
    },
    async ({
      walletAddresses,
      tokenAddress,
      campaignId,
      nodeEndpointGroupId,
      isAllWallet,
      listCampaignProfileId,
    }: any) => {
      const toolCtx = new ToolContext();
      toolCtx.update({
        campaignId,
        nodeEndpointGroupId,
        encryptKey: getSavedEncryptKey(campaignId),
        isAllWallet: isAllWallet !== false,
        listCampaignProfileId,
      });
      const result = await getSolanaTokenBalanceTool(toolCtx).invoke({
        tokenAddress: tokenAddress || "",
        walletAddresses,
        timeoutMs: 15000,
        topN: 5,
        maxWalletsInResponse: 50,
      } as any);
      return wrapText(result.toString());
    },
  );

  server.registerTool(
    "get_evm_token_balance",
    {
      description:
        "Get native or ERC-20 token balance for any EVM wallet address. Provide walletAddresses to query any wallet directly — no campaignId or nodeEndpointGroupId needed. Read-only, no confirmation needed. " +
        ENCRYPT_KEY_NOTE,
      inputSchema: {
        walletAddresses: z
          .array(z.string())
          .optional()
          .describe("EVM wallet addresses to query"),
        tokenAddress: z
          .string()
          .optional()
          .describe(
            "ERC-20 token contract address (0x...), or omit for native token balance",
          ),
        chainKey: z
          .string()
          .optional()
          .describe(
            "EVM chain key inferred from context (e.g. 'ethereum', 'bsc', 'base', 'arbitrum', 'polygon'). Infer from context — never ask the user.",
          ),
        campaignId: z
          .number()
          .optional()
          .describe(
            "Campaign ID (only needed when walletAddresses is omitted)",
          ),
        nodeEndpointGroupId: z
          .number()
          .optional()
          .describe(
            "Node endpoint group ID (auto-detected from DB when omitted)",
          ),
        isAllWallet: z
          .boolean()
          .optional()
          .describe("Use all wallets in campaign (default true)"),
        listCampaignProfileId: z
          .array(z.number())
          .optional()
          .describe(
            "Specific profile IDs to check (when isAllWallet is false)",
          ),
      } as any,
    },
    async ({
      walletAddresses,
      tokenAddress,
      chainKey,
      campaignId,
      nodeEndpointGroupId,
      isAllWallet,
      listCampaignProfileId,
    }: any) => {
      const toolCtx = new ToolContext();
      toolCtx.update({
        campaignId,
        nodeEndpointGroupId,
        chainKey,
        encryptKey: getSavedEncryptKey(campaignId),
        isAllWallet: isAllWallet !== false,
        listCampaignProfileId,
      });
      const result = await getEvmTokenBalanceTool(toolCtx).invoke({
        chainKey: chainKey || "",
        tokenAddress: tokenAddress || "",
        walletAddresses,
        timeoutMs: 15000,
        topN: 5,
        maxWalletsInResponse: 50,
      } as any);
      return wrapText(result.toString());
    },
  );

  registerAgentTaskReadTools(server);
};

export { registerReadTools };
