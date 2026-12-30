import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  listAgentTasksTool,
  getAgentTaskTool,
} from "@/electron/agentCore/baseTool/agentTask";

const wrapText = (text: string) => ({
  content: [{ type: "text" as const, text }],
});

export const registerAgentTaskReadTools = (server: McpServer) => {
  const listInstance = listAgentTasksTool();
  server.registerTool(
    "list_tasks",
    {
      description: listInstance.description,
      inputSchema: listInstance.schema.shape,
    },
    async (args: any) => wrapText((await listInstance.invoke(args)).toString()),
  );

  const getOneInstance = getAgentTaskTool();
  server.registerTool(
    "get_task",
    {
      description: getOneInstance.description,
      inputSchema: getOneInstance.schema.shape,
    },
    async (args: any) =>
      wrapText((await getOneInstance.invoke(args)).toString()),
  );
};
