// Backend of the list_available_variables tool: loads the
// global variables, the workflow and the campaign the same way the runner does (workflow.ts)
import { campaignDB } from "@/electron/database/campaign";
import { settingDB } from "@/electron/database/setting";
import { workflowDB } from "@/electron/database/workflow";
import { SETTING_TYPE, type IWorkflowVariable } from "@/electron/type";
import {
  collectAvailableVariables,
  type AvailableVariablesResult,
} from "../variables/availableVariables";

export type ListAvailableVariablesInput = {
  campaignId?: number;
  workflowId?: number;
};

const loadGlobalVariables = async (): Promise<IWorkflowVariable[]> => {
  const [globalSettingRows, err] = await settingDB.getListSetting(
    1,
    1000,
    undefined,
    undefined,
    SETTING_TYPE.WORKFLOW_GLOBAL_VARIABLE,
  );
  if (err) {
    throw err;
  }
  return (globalSettingRows?.data || [])
    .filter((row) => row.workflowGlobalVariable?.variable)
    .map((row) => row.workflowGlobalVariable!);
};

export const listAvailableVariables = async (
  input: ListAvailableVariablesInput,
): Promise<AvailableVariablesResult> => {
  const globalVariables = await loadGlobalVariables();

  let workflow = null;
  if (input.workflowId) {
    const [workflowRecord, err] = await workflowDB.getOneWorkflow(
      input.workflowId,
    );
    if (err) {
      throw err;
    }
    if (!workflowRecord) {
      throw new Error(`Workflow ${input.workflowId} not found`);
    }
    workflow = workflowRecord;
  }

  let campaign = null;
  if (input.campaignId) {
    const [campaignRecord, err] = await campaignDB.getOneCampaign(
      input.campaignId,
    );
    if (err) {
      throw err;
    }
    if (!campaignRecord) {
      throw new Error(`Campaign ${input.campaignId} not found`);
    }
    campaign = campaignRecord;
  }

  return collectAvailableVariables({ globalVariables, workflow, campaign });
};
