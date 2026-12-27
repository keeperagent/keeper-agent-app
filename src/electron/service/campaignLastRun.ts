import _ from "lodash";
import { campaignDB } from "@/electron/database/campaign";
import { pipelineExecutionDB } from "@/electron/database/pipelineExecution";
import { runManager } from "@/electron/simulator/workflow/runManager";
import { CAMPAIGN_STATUS, SORT_ORDER } from "@/electron/constant";
import { getRunStatus } from "@/electron/runStatus";
import { ICampaign, IRunSummary, ISorter } from "@/electron/type";

export const SORT_BY_LAST_RUN = "lastRun";

type ICampaignTarget = Pick<
  ICampaign,
  "id" | "listWorkflowId" | "listPipelineId"
>;

// latest runs of many campaigns, read with 2 queries instead of 1 per campaign
export const loadLastRuns = async (listCampaign: ICampaignTarget[]) => {
  const listCampaignId = listCampaign.map((campaign) => campaign.id!);
  const listWorkflowId = _.uniq(
    listCampaign.flatMap((campaign) => campaign.listWorkflowId || []),
  );
  const listPipelineId = _.uniq(
    listCampaign.flatMap((campaign) => campaign.listPipelineId || []),
  );
  const [mapWorkflowRun, mapPipelineRun] = await Promise.all([
    pipelineExecutionDB.getLatestWorkflowRunByCampaign(
      listCampaignId,
      listWorkflowId,
    ),
    pipelineExecutionDB.getLatestExecutionByCampaign(
      listCampaignId,
      listPipelineId,
    ),
  ]);

  const ofWorkflow = (
    campaignId: number,
    workflowId: number,
  ): IRunSummary | undefined =>
    mapWorkflowRun.get(`${campaignId}:${workflowId}`);
  const ofPipeline = (
    campaignId: number,
    pipelineId: number,
  ): IRunSummary | undefined =>
    mapPipelineRun.get(`${campaignId}:${pipelineId}`);
  // the newest run of all workflows and pipelines the campaign has now
  const ofCampaign = (campaign: ICampaignTarget): IRunSummary | undefined => {
    const listRun = [
      ...(campaign.listWorkflowId || []).map((id) =>
        ofWorkflow(campaign.id!, id),
      ),
      ...(campaign.listPipelineId || []).map((id) =>
        ofPipeline(campaign.id!, id),
      ),
    ];
    return _.maxBy(_.compact(listRun), "startedAt");
  };

  return { ofWorkflow, ofPipeline, ofCampaign };
};

// ids of the campaigns to show, in the order to show them
export const findCampaignIdsByRun = async (
  status?: CAMPAIGN_STATUS,
  sortField?: ISorter,
): Promise<number[]> => {
  const [listCampaign] = await campaignDB.getListCampaignSummary();
  const lastRuns = await loadLastRuns(listCampaign);
  const runningByCampaign = _.groupBy(runManager.list(), "campaignId");

  const listMatch = listCampaign
    .map((campaign) => ({ campaign, lastRun: lastRuns.ofCampaign(campaign) }))
    .filter(
      ({ campaign, lastRun }) =>
        !status ||
        getRunStatus(lastRun, runningByCampaign[campaign.id] || []) === status,
    );

  // newest first unless "Ascending" is picked. Campaigns without a run always come last
  const [listWithRun, listWithoutRun] = _.partition(listMatch, "lastRun");
  const listSorted = _.orderBy(
    listWithRun,
    [({ lastRun }) => lastRun?.startedAt || 0],
    [sortField?.order === SORT_ORDER.ASC ? "asc" : "desc"],
  );
  return [...listSorted, ...listWithoutRun].map(({ campaign }) => campaign.id);
};
