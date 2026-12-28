import { LLM_PROVIDERS, isProviderConfigured } from "@/config/llmProviders";
import { IPreference, ISetupStatus } from "@/electron/type";

export enum StepKey {
  CHROME = "chrome",
  WORKFLOW = "workflow",
  PROFILE = "profile",
  CAMPAIGN = "campaign",
  AI = "ai",
  WALLET = "wallet",
}

export type IStep = {
  key: StepKey;
  isDone: boolean;
  isStarted?: boolean; // e.g. the group exists, but it has no profiles yet
  isChromeMissing?: boolean; // a workflow can't run without it
  link?: string; // where the button goes. Chrome has none, it downloads on the page
};

// the values below are VIEW_MODE of the Profile and Wallet pages
const getProfileLink = (groupId: number | null): string =>
  groupId
    ? `/dashboard/profile?group=${groupId}&mode=PROFILE&openModal=true`
    : "/dashboard/profile?openModal=true";

const getWalletLink = (groupId: number | null): string =>
  groupId
    ? `/dashboard/wallet?group=${groupId}&mode=WALLET&openModal=true`
    : "/dashboard/wallet?openModal=true";

const getWorkflowLink = (workflowId: number | null): string =>
  workflowId
    ? `/dashboard/workflow?workflowId=${workflowId}`
    : "/dashboard/workflow?openModal=true";

const getCampaignLink = (campaignId: number | null): string =>
  campaignId
    ? `/dashboard/campaign?campaignId=${campaignId}&openModal=true`
    : "/dashboard/campaign?openModal=true";

const hasChrome = (preference: IPreference | null): boolean =>
  Boolean(preference?.isChromeDownloaded || preference?.customChromePath);

const hasAiProvider = (preference: IPreference | null): boolean =>
  Boolean(preference?.useCodexCLI) ||
  LLM_PROVIDERS.some((provider) => isProviderConfigured(provider, preference));

export const getListStep = (
  status: ISetupStatus,
  preference: IPreference | null,
): IStep[] => [
  { key: StepKey.CHROME, isDone: hasChrome(preference) },
  {
    key: StepKey.WORKFLOW,
    isDone: status.hasWorkflowRun,
    isStarted: Boolean(status.lastWorkflowId),
    isChromeMissing: !hasChrome(preference),
    link: getWorkflowLink(status.lastWorkflowId),
  },
  {
    key: StepKey.PROFILE,
    isDone: status.hasProfile,
    isStarted: Boolean(status.lastProfileGroupId),
    link: getProfileLink(status.lastProfileGroupId),
  },
  {
    key: StepKey.CAMPAIGN,
    isDone: status.hasReadyCampaign,
    isStarted: Boolean(status.incompleteCampaignId),
    link: getCampaignLink(status.incompleteCampaignId),
  },
];

export const getListOptionalStep = (
  status: ISetupStatus,
  preference: IPreference | null,
): IStep[] => [
  {
    key: StepKey.AI,
    isDone: hasAiProvider(preference),
    link: "/dashboard/setting?tab=AGENT_SETTING",
  },
  {
    key: StepKey.WALLET,
    isDone: status.hasWallet,
    isStarted: Boolean(status.lastWalletGroupId),
    link: getWalletLink(status.lastWalletGroupId),
  },
];

export const getStepText = (step: IStep) => {
  const prefix = `welcome.${step.key}`;
  return {
    title: `${prefix}.title`,
    description: step.isStarted
      ? `${prefix}.nextDescription`
      : `${prefix}.description`,
    button: step.isStarted ? `${prefix}.nextButton` : `${prefix}.button`,
  };
};
