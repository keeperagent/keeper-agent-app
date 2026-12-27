import _ from "lodash";
import { campaignDB } from "@/electron/database/campaign";
import { workflowDB } from "@/electron/database/workflow";
import { pipelineDB } from "@/electron/database/pipeline";
import { scheduleDB } from "@/electron/database/schedule";
import { pipelineExecutionDB } from "@/electron/database/pipelineExecution";
import { runManager } from "@/electron/simulator/workflow/runManager";
import { CAMPAIGN_STATUS, SORT_ORDER } from "@/electron/constant";
import { getRunStatus } from "@/electron/runStatus";
import {
  ICampaign,
  IRunningWorkflow,
  IRunSummary,
  ISorter,
} from "@/electron/type";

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

type IRunItem = {
  id: number;
  lastRun?: IRunSummary;
  listRunning: IRunningWorkflow[];
};

// ids of the items with this status, in the order to show them
const filterAndSortByRun = (
  listItem: IRunItem[],
  status?: CAMPAIGN_STATUS,
  sortField?: ISorter,
): number[] => {
  const listMatch = listItem.filter(
    ({ lastRun, listRunning }) =>
      !status || getRunStatus(lastRun, listRunning) === status,
  );

  // newest first unless "Ascending" is picked. Items without a run always come last
  const [listWithRun, listWithoutRun] = _.partition(listMatch, "lastRun");
  const listSorted = _.orderBy(
    listWithRun,
    [({ lastRun }) => lastRun?.startedAt || 0],
    [sortField?.order === SORT_ORDER.ASC ? "asc" : "desc"],
  );
  return [...listSorted, ...listWithoutRun].map(({ id }) => id);
};

export const findCampaignIdsByRun = async (
  status?: CAMPAIGN_STATUS,
  sortField?: ISorter,
): Promise<number[]> => {
  const [listCampaign] = await campaignDB.getListCampaignSummary();
  const lastRuns = await loadLastRuns(listCampaign);
  const runningByCampaign = _.groupBy(runManager.list(), "campaignId");
  const listItem = listCampaign.map((campaign) => ({
    id: campaign.id,
    lastRun: lastRuns.ofCampaign(campaign),
    listRunning: runningByCampaign[campaign.id] || [],
  }));
  return filterAndSortByRun(listItem, status, sortField);
};

export const findWorkflowIdsByRun = async (
  status?: CAMPAIGN_STATUS,
  sortField?: ISorter,
): Promise<number[]> => {
  const [listWorkflow] = await workflowDB.getWorkflowNames();
  const mapLastRun = await pipelineExecutionDB.getLatestWorkflowRun(
    listWorkflow.map((workflow) => workflow.id),
  );
  const runningByWorkflow = _.groupBy(runManager.list(), "workflowId");
  const listItem = listWorkflow.map(({ id }) => ({
    id,
    lastRun: mapLastRun.get(id),
    listRunning: runningByWorkflow[id] || [],
  }));
  return filterAndSortByRun(listItem, status, sortField);
};

const findIdsByStatus = async (
  column: "pipelineId" | "scheduleId",
  listId: number[],
  status: CAMPAIGN_STATUS,
): Promise<number[]> => {
  const mapLastRun = await pipelineExecutionDB.getLatestExecution(
    column,
    listId,
  );
  const mapRunning = _.groupBy(runManager.list(), column);
  const listItem = listId.map((id) => ({
    id,
    lastRun: mapLastRun.get(id),
    listRunning: mapRunning[id] || [],
  }));

  return filterAndSortByRun(listItem, status);
};

export const findPipelineIdsByStatus = async (
  status: CAMPAIGN_STATUS,
): Promise<number[]> => {
  const listPipelineId = await pipelineDB.getAllPipelineId();
  return findIdsByStatus("pipelineId", listPipelineId, status);
};

export const findScheduleIdsByStatus = async (
  status: CAMPAIGN_STATUS,
): Promise<number[]> => {
  const listScheduleId = await scheduleDB.getAllScheduleId();
  return findIdsByStatus("scheduleId", listScheduleId, status);
};
