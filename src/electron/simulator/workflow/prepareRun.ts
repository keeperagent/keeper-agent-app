import {
  EXTENSION,
  EXTENSION_NAME_SEARCH,
  PROFILE_TYPE,
  WORKFLOW_TYPE,
} from "@/electron/constant";
import {
  ICampaign,
  IFlowProfile,
  IGenerateProfileNodeConfig,
  INodeConfig,
  IWorkflowVariable,
  SETTING_TYPE,
} from "@/electron/type";
import { settingDB } from "@/electron/database/setting";
import { extensionDB } from "@/electron/database/extension";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { unlockCampaignProfile } from "@/electron/service/campaignProfile";
import { decryptListGlobalVariable } from "@/electron/service/globalVariable";
import { licenseService } from "@/electron/service/licenseService";
import { sleep } from "@/electron/simulator/util";
import { INode, IRunInput, IWorkflowData } from "./common";
import { getClaimedProfileIds } from "./profileClaim";
import { getFirstStep } from "./nextStep";

// just after the app starts, the license may still be loading: wait up to 10 seconds for it
const LICENSE_WAIT_INTERVAL_MS = 500;
const MAX_LICENSE_WAIT_COUNT = 20;

export const checkLicense = async (): Promise<Error | null> => {
  let waitCount = 0;
  while (!licenseService.isReady && waitCount < MAX_LICENSE_WAIT_COUNT) {
    await sleep(LICENSE_WAIT_INTERVAL_MS);
    waitCount += 1;
  }
  return licenseService.isFreeTier
    ? new Error("Can not run workflow with free tier")
    : null;
};

export const loadGlobalVariables = async (
  workflowData: string,
): Promise<[IWorkflowVariable[], Error | null]> => {
  const [globalSettingRows, err] = await settingDB.getListSetting(
    1,
    1000,
    undefined,
    undefined,
    SETTING_TYPE.WORKFLOW_GLOBAL_VARIABLE,
  );
  if (err) {
    return [[], err];
  }
  return decryptListGlobalVariable(globalSettingRows?.data || [], workflowData);
};

const CHECK_KEY_PROFILE_COUNT = 10;

/**
 * Stops the run before it starts when the typed key can't open some of its first 10 profiles.
 * Example: "3 of the first 10 profiles can't be decrypted with this key"
 * No key is fine: a workflow that never uses the wallet or resources runs without it.
 */
export const checkEncryptKey = async (
  campaign: ICampaign,
  { encryptKey, shouldResetRound }: IRunInput,
): Promise<Error | null> => {
  if (!encryptKey) {
    return null;
  }

  // the profiles that ProfilePicker takes first
  const [result, err] = await campaignProfileDB.getListCampaignProfile({
    page: 1,
    pageSize: CHECK_KEY_PROFILE_COUNT,
    isActive: true,
    campaignId: campaign.id,
    // after a reset every profile runs again, also the finished ones
    numberOfRound: shouldResetRound ? undefined : campaign.numberOfRound || 1,
    listId:
      campaign.profileType === PROFILE_TYPE.CUSTOM_SELECT
        ? campaign.listCampaignProfileId || []
        : [],
    excludeIds: getClaimedProfileIds(),
    sortField: {
      field: campaign.sortField || "",
      order: campaign.sortOrder || "",
    },
  });
  if (err) {
    return err;
  }

  const listProfile = result?.data || [];
  const listLockedProfile = listProfile.filter(
    (profile) => unlockCampaignProfile(profile, encryptKey).isLocked,
  );
  if (listLockedProfile.length === 0) {
    return null;
  }
  return new Error(
    `${listLockedProfile.length} of the first ${listProfile.length} profiles can't be decrypted with this key`,
  );
};

// makes the profiles of a campaign ready to be picked
export const prepareCampaignProfiles = async ({
  campaignId,
  shouldResetRound,
}: IRunInput): Promise<Error | null> => {
  if (shouldResetRound) {
    const resetRoundErr = await campaignProfileDB.updateListCampaignProfile(
      true,
      [],
      { round: 0 },
      campaignId,
    );
    if (resetRoundErr) {
      return resetRoundErr;
    }
  }
  await campaignProfileDB.resetRunning(
    campaignId,
    getClaimedProfileIds(), // these work in another run now
  );
  return null;
};

// a run without a campaign has no profiles in the database, so it makes its own
// The ids start at 1, because 0 counts as "no id" in checks like if (profile?.id)
export const createTestProfiles = (
  { nodes, edges }: IWorkflowData,
  numberOfThread: number,
  numberOfRound: number,
  { campaignId, workflowId }: IRunInput,
): IFlowProfile[] => {
  const firstNodeId = getFirstStep(nodes, edges).nodeId;
  const firstNode = nodes.find((node: INode) => node.id === firstNodeId);
  const isGenerated =
    firstNode?.data?.config?.workflowType === WORKFLOW_TYPE.GENERATE_PROFILE;
  if (isGenerated) {
    const nodeConfig = firstNode?.data?.config as IGenerateProfileNodeConfig;
    const sleepTime = nodeConfig?.sleep;
    return nodeConfig?.listProfile.map((listVariable, index) => ({
      nodeID: null,
      edgeID: null,
      threadID: "-1",
      isSaveProfile: false,
      listVariable,
      nextRunTimestamp: Date.now() + sleepTime * 1000,
      campaignConfig: {
        isUseProxy: false,
        numberOfRound,
        totalProfileInWorkflow: nodeConfig.listProfile.length,
        isUseBrowser: true,
      },
      profile: { id: index + 1, round: 0, isRunning: false },
      config: { sleep: sleepTime } as INodeConfig,
    }));
  }

  return Array.from({ length: numberOfThread }, (_item, index) => ({
    nodeID: null,
    edgeID: null,
    threadID: "-1",
    isSaveProfile: false,
    listVariable: [],
    campaignConfig: {
      numberOfRound,
      totalScreen: numberOfThread,
      totalProfileInWorkflow: numberOfThread,
      isUseBrowser: true,
      campaignId,
      workflowId,
    },
    profile: {
      id: index + 1,
      round: 0,
      isRunning: false,
      name: "Seed Profile",
    },
  }));
};

export const loadMapExtensionID = async (): Promise<
  [{ [extensionKey: string]: string }, Error | null]
> => {
  const mapExtensionID: { [extensionKey: string]: string } = {};
  const [listExtension, err] = await extensionDB.getListExtensionByName([
    EXTENSION_NAME_SEARCH[EXTENSION.METAMASK],
    EXTENSION_NAME_SEARCH[EXTENSION.PHANTOM_WALLET],
    EXTENSION_NAME_SEARCH[EXTENSION.RABBY_WALLET],
    EXTENSION_NAME_SEARCH[EXTENSION.MARTIAN_WALLET],
  ]);
  if (err) {
    return [mapExtensionID, err];
  }

  Object?.keys(listExtension)?.forEach((extensionNameSearch: string) => {
    Object.keys(EXTENSION_NAME_SEARCH)?.forEach((extensionKey: string) => {
      if (EXTENSION_NAME_SEARCH[extensionKey] === extensionNameSearch) {
        mapExtensionID[extensionKey] = listExtension[extensionNameSearch];
      }
    });
  });
  return [mapExtensionID, null];
};
