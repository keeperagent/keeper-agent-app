import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { campaignDB } from "@/electron/database/campaign";
import { RESPONSE_CODE } from "@/electron/constant";
import { IWorkflowVariable } from "@/electron/type";
import { safeStringify } from "@/electron/agentCore/utils";
import { PlanState, type ToolContext } from "@/electron/agentCore/toolContext";
import { TOOL_KEYS } from "@/electron/constant";
import { licenseService } from "@/electron/service/licenseService";
import { runCoordinator } from "@/electron/execution/runCoordinator";

const schema = z.object({
  campaignId: z.number().describe("Campaign ID"),
  workflowId: z.number().describe("Workflow ID"),
  encryptKey: z
    .string()
    .optional()
    .describe(
      "Encrypt key to decrypt profile data. Required if the workflow uses encrypted data.",
    ),
  variables: z
    .record(z.string())
    .optional()
    .describe(
      'Workflow variable overrides as key-value pairs. e.g. { "walletAddress": "0x123..." }',
    ),
});

export const runWorkflowTool = (toolContext: ToolContext) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.RUN_WORKFLOW,
    description:
      "Run a workflow on a campaign using their IDs. Use search_campaigns or search_workflows first to get the IDs.",
    schema: schema as any,
    func: async ({
      campaignId,
      workflowId,
      encryptKey,
      variables,
    }: {
      campaignId: number;
      workflowId: number;
      encryptKey?: string;
      variables?: Record<string, string>;
    }) => {
      if (
        !toolContext?.autoApprove &&
        toolContext?.planState !== PlanState.APPROVED
      ) {
        return safeStringify({
          error:
            "Cannot run workflow in planning mode. Call confirm_approval with your execution plan first to get user approval.",
          status: "blocked_planning_mode",
        });
      }

      const resolvedEncryptKey = toolContext.encryptKey || encryptKey || "";
      const resolvedVariables = variables || undefined;

      const [campaign, campaignErr] =
        await campaignDB.getOneCampaign(campaignId);
      if (campaignErr || !campaign) {
        throw (
          campaignErr || new Error(`Campaign with ID ${campaignId} not found`)
        );
      }

      const targetWorkflow = (campaign.listWorkflow || []).find(
        (workflow) => workflow.id === workflowId,
      );
      if (!targetWorkflow) {
        return safeStringify({
          error: `Workflow with ID ${workflowId} not found in campaign "${campaign.name}"`,
          availableWorkflows:
            campaign?.listWorkflow?.map((workflow) => ({
              id: workflow.id,
              name: workflow.name,
            })) || [],
        });
      }

      // Build variable overrides
      let overrideListVariable: IWorkflowVariable[] | undefined;
      if (resolvedVariables && Object.keys(resolvedVariables).length > 0) {
        const baseVariables = targetWorkflow.listVariable || [];
        overrideListVariable = baseVariables.map((variable) => ({
          ...variable,
          value:
            resolvedVariables[variable.variable] !== undefined
              ? resolvedVariables[variable.variable]
              : variable.value,
        }));
      }

      const agentResourceLimit = licenseService.isFreeTier;
      if (agentResourceLimit) {
        return safeStringify({ error: RESPONSE_CODE.ERROR });
      }

      const { runId, code, reason, isWaiting } =
        await runCoordinator.startWorkflowManually({
          workflowId,
          campaignId,
          encryptKey: resolvedEncryptKey,
          overrideListVariable,
          shouldResetRound: true, // every profile runs again
        });
      if (code === RESPONSE_CODE.DUPLICATE_ERROR) {
        return safeStringify({
          error: `Workflow "${targetWorkflow.name}" is already running on campaign "${campaign.name}"`,
          code,
        });
      }
      if (!runId) {
        return safeStringify({
          error: reason || "The workflow could not start",
          code,
        });
      }

      return safeStringify({
        message: isWaiting
          ? `Workflow "${targetWorkflow.name}" waits in the queue for campaign "${campaign.name}". It starts by itself when another workflow ends`
          : `Workflow "${targetWorkflow.name}" started on campaign "${campaign.name}"`,
        isWaiting: Boolean(isWaiting),
        runId,
        workflowId,
        campaignId,
        totalProfiles: campaign.totalProfile || 0,
      });
    },
  });
