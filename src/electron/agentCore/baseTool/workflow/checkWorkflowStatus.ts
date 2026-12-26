import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { campaignDB } from "@/electron/database/campaign";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { runManager } from "@/electron/simulator/workflow/runManager";
import { safeStringify } from "@/electron/agentCore/utils";
import { TOOL_KEYS } from "@/electron/constant";

const schema = z.object({
  campaignId: z.number().describe("Campaign ID"),
  workflowId: z.number().describe("Workflow ID"),
});

export const checkWorkflowStatusTool = () =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.CHECK_WORKFLOW_STATUS,
    description:
      "Check the progress and status of a workflow running on a campaign.",
    schema: schema as any,
    func: async ({
      campaignId,
      workflowId,
    }: {
      campaignId: number;
      workflowId: number;
    }) => {
      const [campaign, campaignErr] =
        await campaignDB.getOneCampaign(campaignId);
      if (campaignErr || !campaign) {
        throw (
          campaignErr || new Error(`Campaign with ID ${campaignId} not found`)
        );
      }

      const targetWorkflow = campaign?.listWorkflow?.find(
        (workflow) => workflow.id === workflowId,
      );
      if (!targetWorkflow) {
        throw new Error(
          `Workflow with ID ${workflowId} not found in campaign "${campaign.name}"`,
        );
      }
      const workflowName = targetWorkflow?.name || `ID ${workflowId}`;

      const run = runManager.findLatest(workflowId, campaignId);
      const isRunning = Boolean(run?.isActive);
      const { isWaiting, waitingBrowserCount } = run?.getInfo() || {};
      const currentRound = run?.monitor.currentRound || 0;
      const isSleeping = Boolean(run?.monitor.syncDataToUI().isSleeping);

      const [totalProfile, totalUnFinishedProfile, statusErr] =
        await campaignProfileDB.getCampaignProfileStatus(campaignId);
      if (statusErr) {
        throw statusErr;
      }

      const completed = (totalProfile || 0) - (totalUnFinishedProfile || 0);
      const progress =
        totalProfile > 0 ? Math.round((completed / totalProfile) * 100) : 0;

      return safeStringify({
        campaignName: campaign.name,
        workflowName,
        isRunning,
        isWaitingInQueue: isRunning && Boolean(isWaiting),
        profilesWaitingForBrowser: waitingBrowserCount || 0,
        currentRound,
        isSleeping,
        totalProfile: totalProfile || 0,
        completedProfile: completed,
        progress,
      });
    },
  });
