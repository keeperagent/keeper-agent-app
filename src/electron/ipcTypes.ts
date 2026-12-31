import type { CAMPAIGN_STATUS } from "@/electron/constant";
import type {
  AgentScheduleStatus,
  PipelineExecutionTrigger,
  IAgentProfile,
  ISetting,
  IAgentSkill,
  AgentTaskStatus,
  IAgentTask,
  IAgentTaskChange,
  AgentTaskAction,
  IAgentTaskColumnRequest,
  IAgentTaskFilter,
  ICampaign,
  ICampaignProfile,
  ICheckTokenPriceNodeConfig,
  IEVMSnipeContractNodeConfig,
  IFlowProfile,
  IMcpServer,
  IMcpToken,
  INodeEndpoint,
  INodeEndpointGroup,
  IPreference,
  IProfile,
  IProfileGroup,
  IStaticProxy,
  IStaticProxyGroup,
  IResource,
  IResourceGroup,
  ISchedule,
  IPipeline,
  IWorkflow,
  IWorkflowVariable,
  ISorter,
  ITradeDetail,
  IWallet,
  IWalletGroup,
  IWorkflowGroup,
  LLMProvider,
} from "./type";

// Shared primitives
export type IpcPagePayload = {
  page: number;
  pageSize: number;
  searchText?: string;
};

export type IpcSortedPagePayload = IpcPagePayload & {
  sortField?: ISorter;
};

export type IpcIdPayload = {
  id: number;
};

export type IpcGetWorkflowOutputPayload = {
  workflowId: number;
  campaignId: number;
};

export type IpcDeletePayload = {
  data: number[];
};

export type IpcCreateSampleFilePayload = {
  folderPath: string;
  type: string; // SAMPLE_FILE_TYPE
  groupId?: number;
};

export type IpcExportFilePayload = {
  folderPath: string;
  fileName: string;
};

// Wallet
export type IpcGetListWalletPayload = IpcSortedPagePayload & {
  groupId?: number;
  encryptKey?: string;
};

export type IpcCreateWalletPayload = {
  data: IWallet;
  encryptKey: string;
};

export type IpcUpdateWalletPayload = {
  data: IWallet;
  encryptKey?: string;
  viewKey?: string; // key in the box above the table, only to show the wallet
  isOnlyColor?: boolean;
};

export type IpcImportWalletPayload = {
  groupId: number;
  listFilePath: string[];
  encryptKey?: string;
};

export type IpcExportWalletPayload = IpcExportFilePayload & {
  groupId: number;
  listWalletId: number[];
  encryptKey?: string;
};

export type IpcGenerateRandomWalletPayload = {
  total: number;
  groupId: number;
  encryptKey?: string;
  chainType?: string;
};

export type IpcGenerateWalletFromPhrasePayload = {
  total: number;
  groupId: number;
  phrase: string;
  encryptKey?: string;
  chainType?: string;
};

// WalletGroup
export type IpcGetListWalletGroupPayload = IpcSortedPagePayload;
export type IpcCreateWalletGroupPayload = {
  data: IWalletGroup;
  isQuickMapCampaign: boolean;
};
export type IpcUpdateWalletGroupPayload = {
  data: IWalletGroup;
};
export type IpcGetWalletGroupDependencyPayload = {
  listWalletGroupId: number[];
};

// Workflow
export type IpcGetListWorkflowPayload = IpcSortedPagePayload & {
  groupId?: number;
  status?: CAMPAIGN_STATUS;
};
export type IpcCreateWorkflowPayload = {
  requestId?: string;
  data: IWorkflow;
};
export type IpcUpdateWorkflowPayload = {
  requestId?: string;
  data: IWorkflow;
};

export type IpcExportWorkflowPayload = IpcExportFilePayload & {
  listWorkflowId?: number[];
};

export type IpcImportWorkflowPayload = {
  listFilePath: string[];
};

// WorkflowGroup
export type IpcGetListWorkflowGroupPayload = IpcSortedPagePayload;
export type IpcCreateWorkflowGroupPayload = {
  data: IWorkflowGroup;
};
export type IpcUpdateWorkflowGroupPayload = {
  data: IWorkflowGroup;
};

// Campaign
export type IpcGetListCampaignPayload = IpcSortedPagePayload & {
  status?: CAMPAIGN_STATUS;
};
export type IpcCreateCampaignPayload = {
  data: ICampaign;
};
export type IpcUpdateCampaignPayload = {
  data: ICampaign;
};

export type IpcExportCampaignProfilePayload = IpcExportFilePayload & {
  campaignId: number;
  encryptKey?: string;
};

export type IpcExportCampaignPayload = IpcExportFilePayload & {
  campaignId: number;
};

export type IpcImportCampaignPayload = {
  campaignId: number;
  filePath: string;
};

// CampaignProfile
export type IpcGetListCampaignProfilePayload = IpcSortedPagePayload & {
  campaignId: number;
  encryptKey?: string;
  isRunning?: boolean;
  isActive?: boolean;
};

export type IpcUpdateCampaignProfilePayload = {
  data: ICampaignProfile;
  requestId: string;
  encryptKey?: string;
};

export type IpcUpdateListCampaignProfilePayload = {
  listID: number[];
  profile: ICampaignProfile;
  resetAll: boolean;
  campaignId: number;
};

export type IpcOpenCampaignProfilePayload = {
  flowProfile: IFlowProfile;
};
export type IpcCloseCampaignProfilePayload = {
  campaignId: number;
  flowProfile?: IFlowProfile; // without it: every opened browser of the campaign
};

export type IpcGetCampaignProfileStatusPayload = {
  campaignId?: number;
  workflowId?: number;
};

export type IpcGetCampaignProfileCalculatedValuePayload = {
  campaignId: number;
  listColumn?: string[];
  useProvidedColumn?: boolean;
};

export type IpcGetCampaignProfileColumnStatsPayload = {
  campaignId: number;
};

// Profile
export type IpcGetListProfilePayload = IpcPagePayload & {
  groupId?: number;
  encryptKey?: string;
};

export type IpcCreateProfilePayload = {
  numberOfProfile: number;
  walletGroupId?: number;
  listResourceGroupId: number[];
  groupId: number;
};

export type IpcUpdateProfilePayload = {
  data: IProfile;
};

export type IpcExportProfilePayload = IpcExportFilePayload & {
  groupId: number;
  encryptKey?: string;
};

// ProfileGroup
export type IpcGetListProfileGroupPayload = IpcSortedPagePayload;
export type IpcCreateProfileGroupPayload = {
  data: IProfileGroup;
};
export type IpcUpdateProfileGroupPayload = {
  data: IProfileGroup;
};

// Resource
export type IpcGetListResourcePayload = IpcPagePayload & {
  groupId?: number;
  encryptKey?: string;
};

export type IpcCreateResourcePayload = {
  data: IResource;
  encryptKey?: string;
};
export type IpcUpdateResourcePayload = {
  data: IResource;
  encryptKey?: string;
};

export type IpcGetListWalletActivityPayload = IpcPagePayload & {
  walletAddress?: string;
  walletGroupId?: number;
};

// the wallets chosen in the chat of an agent
export type IpcGetListAgentTradePayload = {
  campaignId: number;
  isAllWallet: boolean;
  listCampaignProfileId: number[];
  limit: number;
  walletKey: string; // comes back in the answer, so the page knows which wallets it is for
};

export type IpcGetWalletBalancePayload = {
  requestId: string; // comes back in every answer
  chainKey: string;
  nodeEndpointGroupId: number | null;
  campaignId: number;
  isAllWallet: boolean;
  listCampaignProfileId: number[];
  encryptKey: string;
  isLoadAll: boolean; // false: only the first wallets
  isReload: boolean; // true: read all balances again
};

export type IpcGetWalletTradeReplayPayload = {
  walletAddress: string;
  chain: string;
  tokenAddress: string;
  // Computes PnL from just this one trade instead of querying the DB
  singleTradeDetail?: ITradeDetail;
};

export type IpcImportResourcePayload = {
  groupId: number;
  listFilePath: string[];
  encryptKey?: string;
};

export type IpcExportResourcePayload = IpcExportFilePayload & {
  groupId: number;
  encryptKey?: string;
};

// ResourceGroup
export type IpcGetListResourceGroupPayload = IpcSortedPagePayload;
export type IpcCreateResourceGroupPayload = {
  data: IResourceGroup;
};
export type IpcUpdateResourceGroupPayload = {
  data: IResourceGroup;
};

export type IpcExportResourceGroupPayload = IpcExportFilePayload & {
  resourceGroupId: number;
};

export type IpcImportResourceGroupPayload = {
  resourceGroupId: number;
  filePath: string;
};

// StaticProxy
export type IpcGetListStaticProxyPayload = IpcPagePayload & {
  groupId?: number;
};
export type IpcCreateStaticProxyPayload = {
  data: IStaticProxy[];
};
export type IpcUpdateStaticProxyPayload = {
  data: IStaticProxy;
};

// StaticProxyGroup
export type IpcGetListStaticProxyGroupPayload = IpcPagePayload;
export type IpcCreateStaticProxyGroupPayload = {
  data: IStaticProxyGroup;
};
export type IpcUpdateStaticProxyGroupPayload = {
  data: IStaticProxyGroup;
};

// NodeEndpoint
export type IpcGetListNodeEndpointPayload = IpcPagePayload & {
  groupId?: number;
};
export type IpcCreateNodeEndpointPayload = {
  data: INodeEndpoint[];
};
export type IpcUpdateNodeEndpointPayload = {
  data: INodeEndpoint;
};

// NodeEndpointGroup
export type IpcGetListNodeEndpointGroupPayload = IpcPagePayload;
export type IpcCreateNodeEndpointGroupPayload = {
  data: INodeEndpointGroup;
};
export type IpcUpdateNodeEndpointGroupPayload = {
  data: INodeEndpointGroup;
};

// Schedule
export type IpcGetListSchedulePayload = IpcPagePayload & {
  sortBy?: ISorter;
  scheduleId?: number;
  status?: CAMPAIGN_STATUS;
};
export type IpcGetListScheduleRunPayload = {
  startTime: number;
  endTime: number;
};
export type IpcCreateSchedulePayload = {
  data: ISchedule;
};
export type IpcUpdateSchedulePayload = {
  data: ISchedule;
};

// Pipeline
export type IpcGetListPipelinePayload = IpcPagePayload & {
  sortBy?: ISorter;
  pipelineId?: number;
  workflowId?: number;
  status?: CAMPAIGN_STATUS;
};
export type IpcGetOnePipelinePayload = {
  pipelineId: number;
};
export type IpcCreatePipelinePayload = {
  data: IPipeline;
};
export type IpcUpdatePipelinePayload = {
  data: IPipeline;
};
export type IpcDuplicatePipelinePayload = {
  pipelineId: number;
};
export type IpcRunPipelinePayload = {
  pipelineId: number;
  campaignId: number;
  encryptKey?: string;
  isRerun?: boolean; // started with Re-run in History
};
export type IpcGetListPipelineExecutionPayload = IpcPagePayload & {
  status?: AgentScheduleStatus;
  pipelineId?: number;
  campaignId?: number;
  scheduleId?: number;
  triggerType?: PipelineExecutionTrigger;
  fromTime?: number;
  toTime?: number;
};
export type IpcStopPipelinePayload = {
  pipelineId: number;
  campaignId: number;
};
export type IpcGetPipelineProgressPayload = {
  pipelineId: number;
  campaignId: number;
};

// Extension
export type IpcGetListExtensionPayload = {
  searchText?: string;
};
export type IpcGetListExtensionByNamePayload = {
  listExtensionName: string[];
};
export type IpcImportExtensionPayload = {
  listFile: any[];
};
export type IpcGetExtensionIdOnBrowserPayload = {
  extensionPath: string;
  id: number;
};

// McpServer
export type IpcGetListMcpServerPayload = IpcSortedPagePayload & {
  groupId?: number;
};

export type IpcCreateMcpServerPayload = {
  data: IMcpServer;
};
export type IpcUpdateMcpServerPayload = {
  data: IMcpServer;
};

export type IpcGetMcpServerToolsPayload = {
  serverId: number;
  serverName: string;
  config: string;
};

// Preference
export type IpcUpdatePreferencePayload = {
  requestId?: string;
  data: IPreference;
  recreateAgents?: boolean;
};

// NodeSecret
export type IpcUpsertNodeSecretPayload = {
  requestId?: string;
  workflowId: number;
  nodeId: string;
  encryptKey?: string;
};

export type IpcGetNodeSecretPayload = {
  requestId?: string;
  workflowId: number;
  nodeId: string;
};

// MasterPassword
export type IpcSetupMasterPasswordPayload = {
  password: string;
  email: string;
};
export type IpcVerifyMasterPasswordPayload = {
  password: string;
  email: string;
};
export type IpcResetMasterPasswordPayload = {
  newPassword?: string;
  email: string;
};

// Workflow
export type IpcTerminateThreadPayload = {
  runId?: string;
  listThreadID: string[];
  requestId?: string;
  campaignId?: number;
  workflowId?: number;
};

export type IpcStartWorkflowPayload = {
  workflowId: number;
  campaignId?: number;
  encryptKey?: string;
  overrideListVariable?: IWorkflowVariable[];
};

export type IpcStopWorkflowPayload = {
  runId?: string;
  workflowId?: number;
  campaignId?: number;
};

export type IpcPauseWorkflowPayload = {
  runId: string;
  isPaused: boolean; // false: Continue
};

// a run ended by itself, so not by Stop
export type IRunEndedPayload = {
  runId: string;
  isRunWithCampaign: boolean;
  error?: string; // the run itself could not work, for example no license
  success: number; // number of profiles
  failed: number;
  skipped: number;
};

// 0 when the user left the editor
export type IpcSetOpenInEditorPayload = {
  workflowId: number;
  campaignId: number;
};

export type IpcGetThreadVariablePayload = {
  requestId: string;
  runId: string;
  threadID: string;
};

export type IpcSyncWorkflowPayload = {
  workflowId: number;
  campaignId?: number;
};

export type IpcGetSampleContractSniperResultPayload = {
  config: IEVMSnipeContractNodeConfig;
  sampleSize?: number;
  campaignId?: number;
  workflowId?: number;
};

export type IpcGetPriceCheckingDataPayload = {
  config: ICheckTokenPriceNodeConfig;
};
export type IpcGetMarketcapCheckingDataPayload = {
  config: ICheckTokenPriceNodeConfig;
};
export type IpcRunJavascriptCodePayload = {
  code: string;
  listVariable?: any[];
};

// AgentSkill
export type IpcGetListAgentSkillPayload = IpcSortedPagePayload;
export type IpcCreateAgentSkillPayload = {
  data: IAgentSkill;
};
export type IpcUpdateAgentSkillPayload = {
  data: IAgentSkill;
};

// Setting
export type IpcGetListSettingPayload = IpcSortedPagePayload & {
  type?: string;
  scopeId?: number | null;
};
export type IpcCreateSettingPayload = {
  data: ISetting;
};
export type IpcUpdateSettingPayload = {
  data: ISetting;
};

// Agent profile
export type IpcGetListAgentProfilePayload = IpcPagePayload & {
  isActive?: boolean;
  includeWorkflowAgent?: boolean;
};
export type IpcGetOneAgentProfilePayload = {
  id: number;
};
export type IpcGetAgentProfileEncryptKeyPayload = {
  id: number;
};
export type IpcCreateAgentProfilePayload = {
  data: Partial<IAgentProfile>;
};
export type IpcUpdateAgentProfilePayload = {
  data: IAgentProfile;
};
export type IpcGetAgentProfileMemoryPayload = {
  agentProfileId: number;
};
export type IpcSaveAgentProfileMemoryPayload = {
  agentProfileId: number;
  content: string;
};
export type IpcGetAgentProfileHistoryPayload = {
  agentProfileId: number;
  pageSize: number;
  cursor?: number; // createAt of the last item already shown
};

// AgentTask
export type IpcGetAgentTaskBoardPayload = {
  requestId: number;
  listColumn: IAgentTaskColumnRequest[];
  filter: IAgentTaskFilter;
};
export type IpcGetOneAgentTaskPayload = { id: number };
export type IpcDeleteAllAgentTaskPayload = {
  listStatus: AgentTaskStatus[];
  filter: IAgentTaskFilter;
};
export type IpcRetryFailedAgentTaskPayload = { filter: IAgentTaskFilter };
export type IpcGetAgentTaskLogPayload = { taskId: number };
export type IpcGetLiveToolCallsPayload = { taskId: number };
export type IpcCreateAgentTaskPayload = {
  data: Partial<IAgentTask>;
};
export type IpcUpdateAgentTaskPayload = {
  id: number;
  data: Omit<IAgentTaskChange, "status">; // send an action to change the status
};
export type IpcSendAgentTaskActionPayload = {
  id: number;
  action: AgentTaskAction;
};
export type IpcRerunAgentTaskPayload = {
  id: number;
};
export type IpcGetAgentAnalyticsPayload = {
  totalDay: number; // 7 = today and the 6 days before
  withUsage?: boolean; // also count the runs and tool calls of each agent, slower
};

// AgentCore
export type IpcAgentCreateSessionPayload = {
  provider?: LLMProvider;
  agentProfileId?: number | null;
  topicId?: number | null; // null: a new chat
  requestId?: string;
};
export type IpcAgentRunPayload = {
  sessionId: string;
  input: string;
  displayText?: string; // only the words of the user, this text is saved
  encryptKey?: string;
};
export type IpcAgentStopPayload = {
  sessionId?: string;
};
export type IpcAgentChangeProviderPayload = {
  sessionId: string;
  provider: LLMProvider;
};
export type IpcAgentGetStatusPayload = {
  sessionId?: string;
};
// Browser
export type IpcDownloadBrowserPayload = {
  revision: string;
};

// Database
export type IpcExportDatabasePayload = {
  folderPath: string;
};
export type IpcImportDatabasePayload = {
  filePath: string;
};

// Dialog
export type IpcChooseFilePayload = {
  filters?: { name: string; extensions: string[] }[];
  multiple?: boolean;
};

export type IpcReadFileAsDataUrlPayload = {
  path: string;
  requestId?: string;
};

export type IpcSaveClipboardImagePayload = {
  base64: string;
  mimeType: string;
  requestId?: string;
};

export type IpcDeleteTempFilePayload = {
  path: string;
};

export type IpcOpenFolderPayload = {
  folderPath?: string;
  skillFolderName?: string;
  isOpenFile?: boolean;
};

export type IpcCheckModelCapabilityPayload = {
  modelName: string;
  provider: LLMProvider;
  requestId?: string;
};

// File
export type IpcFolderStatisticPayload = {
  limit: number;
};

// Window
export type IpcOpenExternalLinkPayload = {
  url: string;
};

// RelationshipGraph — only the wallets call takes a payload (encryptKey)
export type IpcGetRelationshipGraphWalletsPayload = {
  encryptKey?: string;
};

// EncryptKeyCache
export type IpcGetEncryptKeyCachePayload = {
  campaignId: number;
};
export type IpcSetEncryptKeyCachePayload = {
  campaignId: number;
  value: any;
};

// ChatHistory
export type IpcChatHistoryLoadPayload = {
  topicId: number;
  limit?: number;
  before?: { timestamp: number; id: number } | null;
  requestId?: string;
};

// ChatTopic
export type IpcGetListChatTopicPayload = {
  agentProfileId: number;
  page?: number;
  pageSize?: number;
  searchText?: string;
  openTopicId?: number | null; // also return this one, it can be on another page
  requestId?: string;
};

export type IpcRenameChatTopicPayload = {
  id: number;
  title: string;
};

export type IpcGetListAgentProfileSortedByLastMessagePayload = {
  page: number;
  pageSize: number;
  searchText?: string;
};

// Keeper MCP Token
export type IpcCreateMcpTokenPayload = {
  data: IMcpToken & { plainToken: string };
};

export type IpcDeleteMcpTokenPayload = {
  data: number[];
};

export type IpcWorkflowAgentRunPayload = {
  sessionId: string; // one per conversation
  input: string;
  workflowId?: number;
  campaignId?: number;
  selectedNodeIds?: string[];
  referenceWorkflowIds?: number[];
  referenceGroupIds?: number[];
  canvas?: { nodes: any[]; edges: any[] } | null;
};
export type IpcWorkflowAgentSessionPayload = {
  sessionId: string;
};
export type IpcWorkflowAgentResetPayload = {
  sessionId: string;
  workflowIdToClearChat?: number;
};
export type IpcWorkflowAgentLoadConversationPayload = {
  sessionId: string;
  workflowId: number;
  before?: { timestamp: number; id: number } | null;
  limit?: number;
  requestId?: string;
};
export type IpcWorkflowAgentAnswerPayload = {
  sessionId: string;
  interactionId: string;
  answer: unknown;
};
export type IpcWorkflowAgentCanvasUpdatePayload = {
  sessionId: string;
  canvas: { nodes: any[]; edges: any[] };
};
