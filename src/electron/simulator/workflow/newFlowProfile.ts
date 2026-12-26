import {
  ICampaign,
  ICampaignProfile,
  IFlowProfile,
  IWorkflow,
  IWorkflowVariable,
} from "@/electron/type";
import { IRunInput } from "./common";
import { applyPreviousOutputs } from "./output";
import { buildHandoffVariables, getVariableFromProfile } from "./util";

// what every new profile of one run is made from
type IRunSource = {
  input: IRunInput;
  workflow: IWorkflow | null;
  campaign: ICampaign | null;
  globalVariables: IWorkflowVariable[];
};

// adds what earlier steps of the pipeline produced for this profile
const addPreviousOutputs = (
  listVariable: IWorkflowVariable[],
  { input }: IRunSource,
  profile?: ICampaignProfile,
): IWorkflowVariable[] =>
  applyPreviousOutputs(
    listVariable,
    input.pipelineExecutionId || 0,
    profile?.id,
  );

// a profile that the previous step of the pipeline handed over
export const buildHandoffFlowProfile = (
  source: IRunSource,
  threadID: string,
  handoffFlowProfile: IFlowProfile,
): IFlowProfile => {
  const { input, workflow, globalVariables } = source;
  const { profile, isSaveProfile, campaignConfig, listVariable } =
    handoffFlowProfile;
  const initialTimestamp = new Date().getTime();

  return {
    profile,
    isSaveProfile,
    campaignConfig: {
      ...campaignConfig,
      workflowId: input.workflowId,
      campaignId: input.campaignId,
    },
    threadID,
    initialTimestamp,
    nextRunTimestamp: initialTimestamp,
    listVariable: addPreviousOutputs(
      buildHandoffVariables(listVariable, workflow, globalVariables),
      source,
      profile,
    ),
    loopCounters: {},
  };
};

export const buildCampaignFlowProfile = (
  source: IRunSource,
  threadID: string,
  profile: ICampaignProfile,
): IFlowProfile => {
  const { input, workflow, campaign, globalVariables } = source;
  return {
    nodeID: null,
    listVariable: addPreviousOutputs(
      getVariableFromProfile(profile, campaign, workflow, globalVariables),
      source,
      profile,
    ),
    isSaveProfile: campaign?.isSaveProfile,
    profile,
    threadID,
    initialTimestamp: new Date().getTime(),
    campaignConfig: {
      isUseProxy: Boolean(campaign?.isUseProxy),
      isUseRandomUserAgent: campaign?.isUseRandomUserAgent,
      userAgentCategory: campaign?.userAgentCategory,
      windowWidth: campaign?.windowWidth,
      windowHeight: campaign?.windowHeight,
      isFullScreen: campaign?.isFullScreen,
      totalScreen: campaign?.numberOfThread || 1,
      numberOfRound: campaign?.numberOfRound || 1,
      workflowId: input.workflowId,
      campaignId: input.campaignId,
      isUseBrowser: campaign?.isUseBrowser,
    },
  };
};

// a run without a campaign
export const buildTestFlowProfile = (
  source: IRunSource,
  threadID: string,
  testFlowProfile: IFlowProfile,
): IFlowProfile => {
  const { workflow, globalVariables } = source;
  return {
    ...testFlowProfile,
    listVariable: addPreviousOutputs(
      getVariableFromProfile(null, null, workflow, globalVariables),
      source,
      testFlowProfile.profile,
    ),
    initialTimestamp: new Date().getTime(),
    threadID,
    campaignConfig: {
      ...testFlowProfile.campaignConfig,
      windowWidth: workflow?.windowWidth,
      windowHeight: workflow?.windowHeight,
      isFullScreen: workflow?.isFullScreen,
      totalScreen: workflow?.numberOfThread || 1,
      numberOfRound: workflow?.numberOfRound || 1,
      isUseBrowser: true,
    },
  };
};
