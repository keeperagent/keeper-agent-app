import { ethers } from "ethers";
import {
  CAPTCHA_TYPE,
  CHAIN_TYPE,
  COMPARISION_EXPRESSION,
  CONTRACT_SNIPER_MODE,
  ENCRYPT_MODE,
  EVM_TRANSACTION_TYPE,
  FOLLOW_TWITTER_ACTION,
  HTTP_METHOD,
  IMPORT_WALLET_TYPE,
  KYBERSWAP_CHAIN_KEY,
  LIKE_TWITTER_ACTION,
  LOG_TYPE,
  MATH_EQUATION,
  METAMASK_GAS_MODE,
  NODE_STATUS,
  POOL_TYPE,
  PRICE_DATA_SOURCE,
  PROFILE_STATUS,
  RANDOM_OPTION,
  RETEET_TWITTER_ACTION,
  WORKFLOW_TYPE,
  SCROLL_DIRECTION,
  SCROLL_TYPE,
  SELECTOR_TYPE,
  SET_ATTRIBUTE_MODE,
  TOKEN_TYPE,
  WALLET_BALANCE_STATUS,
  WINDOW_TYPE,
} from "./constant";
import { NODE_ACTION } from "./simulator/constant";
import type { ISimulator } from "./simulator/util";

export enum StepType {
  WORKFLOW = "workflow",
  AGENT = "agent",
}

export enum StepConditionType {
  NONE = "none",
  SKIP_IF_PREV_FAILED = "skip_if_prev_failed",
  LLM = "llm",
}

export enum AgentScheduleStatus {
  RUNNING = "running",
  SUCCESS = "success",
  ERROR = "error",
  SKIPPED = "skipped",
  INTERRUPTED = "interrupted",
}

export enum LLMProvider {
  OPENAI = "openai",
  CLAUDE = "claude",
  GEMINI = "gemini",
  OPENROUTER = "openrouter",
  OLLAMA = "ollama",
}

// api response
export type IGetListResponse<T> = {
  data: T[];
  totalData: number;
  page: number;
  pageSize: number;
  totalPage: number;
};

// wallet
export type IWallet = {
  id?: number;
  index?: number;
  groupId?: number;
  address?: string;
  phrase?: string;
  privateKey?: string;
  note?: string;
  group?: IWalletGroup;
  isEncrypted?: boolean;
  isOriginalEncrypted?: boolean;
  createAt?: number;
  updateAt?: number;
  typeName?: string; // type of blockchain
  color?: string;
};

export type IWalletGroup = {
  id?: number;
  name?: string;
  note?: string;
  createAt?: number;
  updateAt?: number;
  totalWallet?: number;
  typeName?: string;
  portfolioApp?: string;
  listProfileGroup?: IProfileGroup[];
};

export type IWalletCount = {
  totalWallet: number;
  listChain: { portfolioApp: string; total: number }[];
};

export type IWalletActivityStats = {
  listDay: { date: number; total: number; volume: number }[];
  totalSwap: number;
  totalTransfer: number;
  volume: number;
  volumeSwap: number;
  volumeTransfer: number;
  activeWallet: number;
};

export type IWalletStats = IWalletCount & IWalletActivityStats;

export type IGroupTotal = { id: number; name: string; total: number };

export type IProfileCount = {
  listGroup: IGroupTotal[];
  withWallet: number;
};

export type IProfileStats = IProfileCount & {
  inCampaign: number; // profiles in a group that a campaign uses
  activeProfile: number; // profiles in a group that ran in the last 7 days
  listDay: { date: number; total: number }[]; // the same, for each day
};

export type IAgentTaskAnalytics = {
  totalDone: number;
  totalFailed: number;
  avgDurationMs: number;
  pendingNow: number;
  inProgressNow: number;
  listDay: { date: number; done: number; failed: number }[]; // by the day the task finished
};

// who started the work of an agent
export enum AgentWorkOrigin {
  CHAT = "chat",
  TASK = "task",
  PIPELINE = "pipeline",
  WORKFLOW = "workflow",
}

// total = runs: each chat message, task run, agent step of a pipeline, and "Run agent" node
export type IAgentUsage = {
  id: number;
  name: string;
  total: number;
  failed: number;
};

export type IAgentToolUse = {
  origin: AgentWorkOrigin;
  agentId: number;
  toolName: string;
  total: number;
  failed: number;
};

export type IAgentAnalytics = IAgentTaskAnalytics & {
  listAgent: IAgentUsage[];
  listToolUse: IAgentToolUse[];
  // when the agents worked, by local time. Hours without activity are left out
  listHour: {
    weekday: number; // Monday = 0
    hour: number;
    total: number;
  }[];
};

export type IResourceStats = {
  listGroup: IGroupTotal[];
  unusedGroup: number; // groups that no profile group uses
  assignedResource: number; // resources used by at least 1 profile
  sharedResource: number; // resources used by 2 or more profiles
  maxProfilePerResource: number;
  totalColumn: number;
  listEncryptedColumn: { name: string; groupName: string }[];
};

export type ICampaignSummary = {
  id: number;
  name: string;
  color?: string;
  totalProfile: number;
  listWorkflowId: number[];
  listPipelineId: number[];
  isReady: boolean; // has at least one workflow or pipeline
};

export type ICampaignStats = {
  listCampaign: ICampaignSummary[];
  listDay: { date: number; total: number }[]; // campaigns that ran on each of the last 7 days
  activeCampaign: number; // campaigns that ran in the last 7 days
};

export type IWalletActivity = {
  id?: number;
  walletId?: number;
  walletGroupId?: number;
  walletAddress?: string;

  chain?: string; // chainKey — e.g. "solana", KYBERSWAP_CHAIN_KEY.ETHEREUM
  txHash?: string;
  actionType?: string; // WALLET_ACTIVITY_ACTION_TYPE
  protocol?: string; // jupiter | kyberswap | uniswap | ...
  source?: string; // WALLET_ACTIVITY_SOURCE
  receiverAddress?: string; // set for TRANSFER — the recipient wallet

  token0Address?: string;
  token0Symbol?: string;
  token0Amount?: string; // human-readable, kept as string for precision
  token0UsdValue?: number;

  token1Address?: string;
  token1Symbol?: string;
  token1Amount?: string;
  token1UsdValue?: number;

  createAt?: number;
  updateAt?: number;
};

export type ITradeDetail = {
  timestamp: number;
  isBuy: boolean;
  inputAmount: number;
  inputUsd?: number;
  inputSymbol?: string;
  outputAmount: number;
  outputUsd?: number;
  outputSymbol?: string;
  txHash?: string;
};

// PnL for one wallet's position in one token, folded from its own SWAP history only
export type IWalletTrade = {
  walletAddress: string;
  chain: string;
  tokenAddress: string;
  tokenSymbol?: string;
  quantity: number;
  boughtUsd: number;
  soldUsd: number;
  averageBuyPrice: number;
  averageSellPrice: number;
  // soldUsd - boughtUsd + quantity * currentPrice; undefined when no current price could be resolved
  total?: number;
  trades: number;
  firstTimestamp: number;
  lastTimestamp: number;
  tradeDetails: ITradeDetail[];
  excludedActivityCount: number;
};

export type IReplayPoint = {
  timestamp: number;
  price: number;
  quantity: number;
  total: number;
  boughtUsd: number;
  soldUsd: number;
  trades: number;
};

export type IWalletTradeReplay = IWalletTrade & {
  candles: ICandle[];
  replay: IReplayPoint[];
  timeframe: "second" | "minute" | "hour" | "day";
  aggregate: number;
  intervalSeconds: number;
  candlesError?: string;
};

export type ICandle = {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type ITokenCandles = {
  candles: ICandle[];
  intervalSeconds: number;
  timeframe: "second" | "minute" | "hour" | "day";
  aggregate: number;
  network: string;
};

export type IProfile = {
  id?: number;
  name?: string;
  note?: string;
  groupId?: number;
  createAt?: number;
  updateAt?: number;
  walletId?: number;
  walletGroupId?: number;
  listResourceId?: number[];
  wallet?: IWallet;
  listResource?: IResource[];
  group?: IProfileGroup;
};

// Structured log payload for logEveryWhere: message + optional context (campaign, workflow, thread, type)
export type IStructuredLogPayload = {
  message?: string;
  time?: number; // set by logEveryWhere()
  type?: LOG_TYPE;
  campaignId?: number | null;
  workflowId?: number | null;
  campaignName?: string;
  workflowName?: string;
  threadId?: string | number;
};

export type IWorkflow = {
  id?: number;
  name?: string;
  note?: string;
  groupId?: number;
  group?: IWorkflowGroup;
  data?: string;
  numberOfThread?: number;
  numberOfRound?: number;
  windowWidth?: number;
  windowHeight?: number;
  isFullScreen?: boolean;
  color?: string;
  listCampaign?: ICampaign[];
  lastRun?: IRunSummary; // latest run on any campaign, on Campaign.listWorkflow: latest run on that campaign
  createAt?: number;
  updateAt?: number;
  listVariable?: IWorkflowVariable[];
};

export type IWorkflowGroup = {
  id?: number;
  name?: string;
  note?: string;
  createAt?: number;
  updateAt?: number;
  totalWorkflow?: number;
};

export type IResourceGroup = {
  id?: number;
  name?: string;
  note?: string;
  createAt?: number;
  updateAt?: number;
  col1Variable?: string;
  col2Variable?: string;
  col3Variable?: string;
  col4Variable?: string;
  col5Variable?: string;
  col6Variable?: string;
  col7Variable?: string;
  col8Variable?: string;
  col9Variable?: string;
  col10Variable?: string;
  col11Variable?: string;
  col12Variable?: string;
  col13Variable?: string;
  col14Variable?: string;
  col15Variable?: string;
  col16Variable?: string;
  col17Variable?: string;
  col18Variable?: string;
  col19Variable?: string;
  col20Variable?: string;
  col21Variable?: string;
  col22Variable?: string;
  col23Variable?: string;
  col24Variable?: string;
  col25Variable?: string;
  col26Variable?: string;
  col27Variable?: string;
  col28Variable?: string;
  col29Variable?: string;
  col30Variable?: string;
  col1Label?: string;
  col2Label?: string;
  col3Label?: string;
  col4Label?: string;
  col5Label?: string;
  col6Label?: string;
  col7Label?: string;
  col8Label?: string;
  col9Label?: string;
  col10Label?: string;
  col11Label?: string;
  col12Label?: string;
  col13Label?: string;
  col14Label?: string;
  col15Label?: string;
  col16Label?: string;
  col17Label?: string;
  col18Label?: string;
  col19Label?: string;
  col20Label?: string;
  col21Label?: string;
  col22Label?: string;
  col23Label?: string;
  col24Label?: string;
  col25Label?: string;
  col26Label?: string;
  col27Label?: string;
  col28Label?: string;
  col29Label?: string;
  col30Label?: string;
  totalResource?: number;
  col1IsEncrypt?: false;
  col2IsEncrypt?: false;
  col3IsEncrypt?: false;
  col4IsEncrypt?: false;
  col5IsEncrypt?: false;
  col6IsEncrypt?: false;
  col7IsEncrypt?: false;
  col8IsEncrypt?: false;
  col9IsEncrypt?: false;
  col10IsEncrypt?: false;
  col11IsEncrypt?: false;
  col12IsEncrypt?: false;
  col13IsEncrypt?: false;
  col14IsEncrypt?: false;
  col15IsEncrypt?: false;
  col16IsEncrypt?: false;
  col17IsEncrypt?: false;
  col18IsEncrypt?: false;
  col19IsEncrypt?: false;
  col20IsEncrypt?: false;
  col21IsEncrypt?: false;
  col22IsEncrypt?: false;
  col23IsEncrypt?: false;
  col24IsEncrypt?: false;
  col25IsEncrypt?: false;
  col26IsEncrypt?: false;
  col27IsEncrypt?: false;
  col28IsEncrypt?: false;
  col29IsEncrypt?: false;
  col30IsEncrypt?: false;
  typeName?: string;
  listProfileGroup?: IProfileGroup[];
};

export type IResource = {
  id?: number;
  groupId?: number;
  group?: IResourceGroup;
  col1?: string;
  col2?: string;
  col3?: string;
  col4?: string;
  col5?: string;
  col6?: string;
  col7?: string;
  col8?: string;
  col9?: string;
  col10?: string;
  col11?: string;
  col12?: string;
  col13?: string;
  col14?: string;
  col15?: string;
  col16?: string;
  col17?: string;
  col18?: string;
  col19?: string;
  col20?: string;
  col21?: string;
  col22?: string;
  col23?: string;
  col24?: string;
  col25?: string;
  col26?: string;
  col27?: string;
  col28?: string;
  col29?: string;
  col30?: string;
  col1IsEncrypt?: false;
  col2IsEncrypt?: false;
  col3IsEncrypt?: false;
  col4IsEncrypt?: false;
  col5IsEncrypt?: false;
  col6IsEncrypt?: false;
  col7IsEncrypt?: false;
  col8IsEncrypt?: false;
  col9IsEncrypt?: false;
  col10IsEncrypt?: false;
  col11IsEncrypt?: false;
  col12IsEncrypt?: false;
  col13IsEncrypt?: false;
  col14IsEncrypt?: false;
  col15IsEncrypt?: false;
  col16IsEncrypt?: false;
  col17IsEncrypt?: false;
  col18IsEncrypt?: false;
  col19IsEncrypt?: false;
  col20IsEncrypt?: false;
  col21IsEncrypt?: false;
  col22IsEncrypt?: false;
  col23IsEncrypt?: false;
  col24IsEncrypt?: false;
  col25IsEncrypt?: false;
  col26IsEncrypt?: false;
  col27IsEncrypt?: false;
  col28IsEncrypt?: false;
  col29IsEncrypt?: false;
  col30IsEncrypt?: false;
  isEncrypted?: boolean;
  isOriginalEncrypted?: boolean;
  createAt?: number;
  updateAt?: number;
};

// profile
export type IProfileGroup = {
  id?: number;
  name?: string;
  note?: string;
  createAt?: number;
  updateAt?: number;
  walletGroupId?: number;
  listExtensionId?: number[];
  listResourceGroupId?: number[];
  walletGroup?: IWalletGroup;
  listExtension?: IExtension[];
  listResourceGroup?: IResourceGroup[];
  listCampaign?: ICampaign[];
  typeName?: string;
  totalProfile?: number;
};

export type ICampaign = {
  id?: number;
  name?: string;
  note?: string;
  listWorkflowId?: number[];
  listPipelineId?: number[];
  profileGroupId?: number;
  listCampaignProfileId?: number[];
  profileType?: string;
  listCampaignProfile?: ICampaignProfile[];
  listWorkflow?: IWorkflow[];
  listPipeline?: IPipeline[];
  lastRun?: IRunSummary; // latest run of any workflow or pipeline of this campaign
  profileGroup?: IProfileGroup;
  totalProfile?: number;
  numberOfThread?: number;
  numberOfRound?: number;
  sleepBetweenRound?: number;
  isSaveProfile?: boolean;
  isUseProxy?: boolean;
  proxyGroupId?: number;
  proxyGroup?: IStaticProxyGroup;
  reloadDuration?: number;
  defaultOpenUrl?: string;
  isUseRandomUserAgent?: boolean;
  userAgentCategory?: string;
  windowWidth?: number;
  windowHeight?: number;
  isFullScreen?: boolean;
  isUseBrowser?: boolean;
  color?: string;
  col1Variable?: string;
  col2Variable?: string;
  col3Variable?: string;
  col4Variable?: string;
  col5Variable?: string;
  col6Variable?: string;
  col7Variable?: string;
  col8Variable?: string;
  col9Variable?: string;
  col10Variable?: string;
  col11Variable?: string;
  col12Variable?: string;
  col13Variable?: string;
  col14Variable?: string;
  col15Variable?: string;
  col16Variable?: string;
  col17Variable?: string;
  col18Variable?: string;
  col19Variable?: string;
  col20Variable?: string;
  col21Variable?: string;
  col22Variable?: string;
  col23Variable?: string;
  col24Variable?: string;
  col25Variable?: string;
  col26Variable?: string;
  col27Variable?: string;
  col28Variable?: string;
  col29Variable?: string;
  col30Variable?: string;
  col1Label?: string;
  col2Label?: string;
  col3Label?: string;
  col4Label?: string;
  col5Label?: string;
  col6Label?: string;
  col7Label?: string;
  col8Label?: string;
  col9Label?: string;
  col10Label?: string;
  col11Label?: string;
  col12Label?: string;
  col13Label?: string;
  col14Label?: string;
  col15Label?: string;
  col16Label?: string;
  col17Label?: string;
  col18Label?: string;
  col19Label?: string;
  col20Label?: string;
  col21Label?: string;
  col22Label?: string;
  col23Label?: string;
  col24Label?: string;
  col25Label?: string;
  col26Label?: string;
  col27Label?: string;
  col28Label?: string;
  col29Label?: string;
  col30Label?: string;
  sortField?: string;
  sortOrder?: string;
  listColumnForCalculate?: string | string[];
  unitForCalculate?: string;
  columnOrder?: string[];
  listTokenAddress?: string; // the text the user typed, example: "0xabc, 0xdef"
  createAt?: number;
  updateAt?: number;
};

export type ICampaignProfile = {
  isLocked?: boolean; // has encrypted data and the key opens none of it, not saved in the database
  id?: number;
  name?: string;
  note?: string;
  color?: string;
  groupId?: number;
  createAt?: number;
  updateAt?: number;
  walletId?: number;
  walletGroupId?: number;
  walletGroup?: IWalletGroup;
  listResourceId?: number[];
  wallet?: IWallet;
  listResource?: IResource[];
  group?: IProfileGroup;
  campaignId?: number;
  campaign?: ICampaign;
  proxy?: IStaticProxy;
  proxyId?: number;
  round?: number;
  isRunning?: boolean;
  profileFolder?: string; // each profile have its own chrome-profile folder
  profileFolderPath?: string;
  isActive?: boolean;
  col1Value?: string;
  col2Value?: string;
  col3Value?: string;
  col4Value?: string;
  col5Value?: string;
  col6Value?: string;
  col7Value?: string;
  col8Value?: string;
  col9Value?: string;
  col10Value?: string;
  col11Value?: string;
  col12Value?: string;
  col13Value?: string;
  col14Value?: string;
  col15Value?: string;
  col16Value?: string;
  col17Value?: string;
  col18Value?: string;
  col19Value?: string;
  col20Value?: string;
  col21Value?: string;
  col22Value?: string;
  col23Value?: string;
  col24Value?: string;
  col25Value?: string;
  col26Value?: string;
  col27Value?: string;
  col28Value?: string;
  col29Value?: string;
  col30Value?: string;
};

export type IExtension = {
  id?: number;
  extensionId?: string;
  name?: string;
  description?: string;
  version?: string;
  storedAtPath?: string;
  iconPath?: string;
};

export enum WorkflowVariableSourceType {
  GLOBAL = "global",
  WORKFLOW = "workflow",
  OTHER_WORKFLOW = "other_workflow",
  PREVIOUS_OUTPUT = "previous_output", // output of an earlier workflow in the same schedule
}

export enum WorkflowOutputMode {
  ONE_VALUE = "one_value", // last successful profile's value, same for every profile
  PER_PROFILE = "per_profile", // each profile reads the value it produced itself
  ALL_TEXT = "all_text", // every successful value joined by newline
}

// one output row configured on the End node
export type IWorkflowOutputConfig = {
  name: string;
  value: string;
  mode: WorkflowOutputMode;
};

export type IWorkflowOutputs = {
  configs: IWorkflowOutputConfig[];
  finishedAt: number;
  profileValues: { [profileId: string]: { [name: string]: string } };
};

// one output as shown to the user ("View output")
export type IWorkflowOutputView = {
  name: string;
  mode: WorkflowOutputMode;
  value: string;
};

export type IWorkflowVariable = {
  variable: string;
  label?: string;
  value?: any;
  sourceLabel?: string;
  sourceType?: WorkflowVariableSourceType;
  isSecret?: boolean; // from an encrypted resource column or a secret global variable, the UI never gets its value
};

export type IStaticProxyGroup = {
  id?: number;
  name?: string;
  note?: string;
  totalProxyIp?: number;
  listCampaign?: ICampaign[];
  createAt?: number;
  updateAt?: number;
};

export type IStaticProxy = {
  id?: number;
  groupId?: number;
  ip?: string;
  port?: number;
  note?: string;
  protocol?: string; // http, https
  username?: string;
  password?: string;
  createAt?: number;
  updateAt?: number;
};

// a workflow or an agent that uses a node endpoint group
export type INodeEndpointGroupUser = {
  id: number;
  name: string;
  type: "WORKFLOW" | "AGENT";
};

export type INodeEndpointGroup = {
  id?: number;
  name?: string;
  note?: string;
  chainType?: string;
  chainId?: number;
  requestsPerSecond?: number | null;
  totalNodeEndpoint?: number;
  listUsedBy?: INodeEndpointGroupUser[];
  createAt?: number;
  updateAt?: number;
};

export type INodeEndpoint = {
  id?: number;
  groupId?: number;
  endpoint?: string;
  isActive?: boolean;
  createAt?: number;
  updateAt?: number;
};

// Workflow
export type CampaignConfig = {
  isUseProxy?: boolean;
  isUseRandomUserAgent?: boolean;
  userAgentCategory?: string;
  windowWidth?: number;
  windowHeight?: number;
  isFullScreen?: boolean;
  totalScreen?: number;
  defaultOpenUrl?: string;
  numberOfRound?: number;
  totalProfileInWorkflow?: number;
  workflowId?: number;
  campaignId?: number;
  isUseBrowser?: boolean;
};

// FlowProfile is latest status of a Profile flow through Node, Edge of Workflow
export type IFlowProfile = {
  profile?: ICampaignProfile;
  listVariable?: IWorkflowVariable[];
  isSaveProfile?: boolean;
  nodeID?: string | null;
  edgeID?: string | null;
  threadID: string; // which thread FlowProfile belongs to, user can kill thread by remove flowfile
  nextRunTimestamp?: number; // FlowProfile can wait some amount of time before it run
  config?: INodeConfig;
  startTimestamp?: number;
  endTimestamp?: number | null;
  initialTimestamp?: number;
  lastRunDuration?: number;
  isPaused?: boolean; // its node failed with "on error" = Pause
  isHeld?: boolean; // the user paused the run, it waits for Continue
  isWaitingBrowser?: boolean; // its node waits for a free browser
  campaignConfig?: CampaignConfig;
  isConditionSuccess?: boolean;
  loopCounters?: { [nodeId: string]: number };
};

export type INodeConfig =
  | IOpenURLNodeConfig
  | IReloadPageNodeConfig
  | IGoBackNodeConfig
  | ICloseTabNodeConfig
  | IGetWalletBalanceNodeConfig
  | IConvertTokenAmountNodeConfig
  | IGetGasPriceNodeConfig
  | IGetPriorityFeeNodeConfig
  | IGenerateVanityAddressNodeConfig
  | IScrollNodeConfig
  | IClickNodeConfig
  | IClickExtensionNodeConfig
  | IUploadFileNodeConfig
  | ITypeTextNodeConfig
  | ISelectTabNodeConfig
  | IImportMetamaskNodeConfig
  | IUnlockMetamaskNodeConfig
  | IConnectMetamaskNodeConfig
  | IApproveMetamaskNodeConfig
  | ICancelMetamaskNodeConfig
  | IConfirmMetamaskNodeConfig
  | ISolveCaptchaNodeConfig
  | ISwitchWindowNodeConfig
  | IOpenNewTabNodeConfig
  | ILoopNodeConfig
  | ISetAttributeNodeConfig
  | ICrawlTextNodeConfig
  | ILoginTwitterNodeConfig
  | ISaveWalletNodeConfig
  | ISaveResourceNodeConfig
  | ICheckConditionNodeConfig
  | IGetRandomValueNodeConfig
  | IImportRabbyWalletNodeConfig
  | IUnlockRabbyWalletNodeConfig
  | IConnectRabbyWalletNodeConfig
  | ICancelRabbyWalletNodeConfig
  | ISignRabbyWalletNodeConfig
  | IRabbyAddNetworkNodeConfig
  | ICheckElementExistNodeConfig
  | ICalculateNodeConfig
  | IUpdateProfileNodeConfig
  | IImportMartianWalletNodeConfig
  | IApproveMartianWalletNodeConfig
  | ISwitchMartianWalletNodeConfig
  | IUnlockMartianWalletNodeConfig
  | ISelectTokenNodeConfig
  | IFollowTwitterNodeConfig
  | ILikeTwitterNodeConfig
  | IReTweetTwitterNodeConfig
  | IReplyTweetTwitterNodeConfig
  | ISendTelegramNodeConfig
  | IImportPhantomWalletNodeConfig
  | IUnlockPhantomWalletNodeConfig
  | IConnectPhantomWalletNodeConfig
  | IExecuteCodeNodeConfig
  | IOnOffProfileNodeConfig
  | IClickConfirmPhantomWalletNodeConfig
  | ITransferTokenNodeConfig
  | IApproveRevokeEVMNodeConfig
  | ISwapUniswapNodeConfig
  | ISwapKyberswapNodeConfig
  | ISwapJupiterNodeConfig
  | ISwapDflowNodeConfig
  | ISwapCetusNodeConfig
  | IExecuteTransactionNodeConfig
  | IEVMSnipeContractNodeConfig
  | IGetTokenPriceNodeConfig
  | ISelectWalletNodeConfig
  | ICheckResourceNodeConfig
  | IEVMReadFromContractNodeConfig
  | IEVMWriteContractNodeConfig
  | IHttpRequestNodeConfig
  | ICheckMarketcapNodeConfig
  | ICheckTokenPriceNodeConfig
  | IStopWorkflowNodeConfig
  | ILaunchTokenPumpfunNodeConfig
  | IClaimCreatorFeePumpfunNodeConfig
  | IGenerateImageNodeConfig
  | IRunAgentNodeConfig
  | IDebateNodeConfig
  | ICheckpointNodeConfig;

export type ISkipSetting = {
  isSkip: boolean;
  leftSide: string;
  condition: string;
  rightSide: string;
};

// UPDATE_PROFILE @workflowType
export type IUpdateProfileNodeConfig = {
  workflowType?: string;
  status?: string;
  name: string;
  onError?: string;
  onSuccess?: string;
  sleep: number;
  timeout?: number;
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting;
  alertTelegramWhenError?: boolean;

  columnVariable?: string;
  columnVariableName: string;
  columnValue?: string;
};

// CALCULATE @workflowType
export type ICalculateNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  variable?: string; // variable name to store the result

  leftSideEquation?: string; // left side of the equation
  equation?: MATH_EQUATION; // equation type
  rightSideEquation?: string; // right side of the equation
  decimal?: number; // decimal places
};

// CHECK_CONDITION @workflowType
export type ICheckConditionNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  maxConcurrency?: number; // max concurrent threads for this node
  retry?: number; // number of retries on failure

  leftSide?: string; // left side of the condition
  condition?: COMPARISION_EXPRESSION; // condition to check
  rightSide?: string; // right side of the condition
};

// ON_OFF_PROFILE @workflowType
export type IOnOffProfileNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  leftSide?: string; // left side of the condition
  condition?: COMPARISION_EXPRESSION; // condition to check
  rightSide?: string; // right side of the condition
  profileStatus?: PROFILE_STATUS; // status of the profile
};

// GET_RANDOM_VALUE @workflowType
export type IGetRandomValueNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  variable?: string; // variable name to store the result

  type?: RANDOM_OPTION; // type of the random value (RANDOM_NUMBER or RANDOM_VALUE)
  min?: number; // minimum value
  max?: number; // maximum value
  decimal?: number; // decimal places
  listValue?: string[]; // list of values if @type is RANDOM_OPTION.RANDOM_VALUE
};

// SAVE_RESOURCE @workflowType
export type ISaveResourceNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node

  col1?: string; // value of the first column
  col2?: string; // value of the second column
  col3?: string; // value of the third column
  col4?: string; // value of the fourth column
  col5?: string; // value of the fifth column
  col6?: string; // value of the sixth column
  col7?: string; // value of the seventh column
  col8?: string; // value of the eighth column
  col9?: string; // value of the ninth column
  col10?: string; // value of the tenth column
  col11?: string;
  col12?: string;
  col13?: string;
  col14?: string;
  col15?: string;
  col16?: string;
  col17?: string;
  col18?: string;
  col19?: string;
  col20?: string;
  col21?: string;
  col22?: string;
  col23?: string;
  col24?: string;
  col25?: string;
  col26?: string;
  col27?: string;
  col28?: string;
  col29?: string;
  col30?: string;
  resourceGroup?: number; // resource group id
  encryptKey?: string; // secret key, will be empty as default, user need to input the value manually
  mode?: ENCRYPT_MODE; // encrypt mode
  batchValue?: string; // batch value
  isInsertMultipleResource?: boolean; // is insert multiple resource
};

// SAVE_WALLET @workflowType
export type ISaveWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node

  phrase?: string; // phrase of the wallet
  address?: string; // address of the wallet
  privateKey?: string; // private key of the wallet
  walletGroup?: number; // wallet group id
  encryptKey?: string; // secret key, will be empty as default, user need to input the value manually
  mode?: ENCRYPT_MODE; // encrypt mode
};

// IMPORT_MARTIAN_WALLET @workflowType
export type IImportMartianWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  seedPhrase?: string; // seed phrase of the wallet
  extensionID?: string; // extension id of the wallet, will be empty in Workflow, will be filled in runtime
  password?: string; // password of the wallet, default value is "test_password"
};

// UNLOCK_MARTIAN_WALLET @workflowType
export type IUnlockMartianWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: string;
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  extensionID?: string; // extension id of the wallet, will be empty in Workflow, will be filled in runtime
  password?: string; // password of the wallet, default value is "test_password"
};

// APPROVE_MARTIAN_WALLET @workflowType
export type IApproveMartianWalletNodeConfig = {
  workflowType?: string; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
};

// SWITCH_MARTIAN_WALLET @workflowType
export type ISwitchMartianWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
};

// IMPORT_PHANTOM_WALLET @workflowType
export type IImportPhantomWalletNodeConfig = {
  workflowType?: string; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  seedPhrase?: string; // seed phrase of the wallet
  password?: string; // password of the wallet, default value is "test_password"
  extensionID?: string; // extension id of the wallet, will be empty in Workflow, will be filled in runtime
};

// UNLOCK_PHANTOM_WALLET @workflowType
export type IUnlockPhantomWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting;
  alertTelegramWhenError?: boolean; // alert telegram when error

  extensionID?: string; // extension id of the wallet, will be empty in Workflow, will be filled in runtime
  password?: string; // password of the wallet, default value is "test_password"
};

// CONNECT_PHANTOM_WALLET @workflowType
export type IConnectPhantomWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
};

// CLICK_CONFIRM_PHANTOM_WALLET @workflowType
export type IClickConfirmPhantomWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
};

// IMPORT_RABBY_WALLET @workflowType
export type IImportRabbyWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node

  alertTelegramWhenError?: boolean; // alert telegram when error
  privateKey?: string; // private key of the wallet
  seedPhrase?: string; // seed phrase of the wallet
  extensionID?: string; // extension id of the wallet, will be empty in Workflow, will be filled in runtime
  password?: string; // password of the wallet, default value is "test_password"
  importType?: IMPORT_WALLET_TYPE; // import type of the wallet
};

// CONNECT_RABBY_WALLET @workflowType
export type IConnectRabbyWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string;
  ignoreWarning?: boolean;
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
};

// CANCEL_RABBY_WALLET @workflowType
export type ICancelRabbyWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
};

// SIGN_RABBY_WALLET @workflowType
export type ISignRabbyWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  ignoreWarning?: boolean; // ignore warning from Rabby when signing transaction
  isCustomGasLimit?: boolean; // is custom gas limit
  isCustomGasPrice?: boolean; // is custom gas price
  gasOption?: string; // gas option
  gasLimit?: number; // gas limit
  gasPrice?: number; // gas price
};

// UNLOCK_RABBY_WALLET @workflowType
export type IUnlockRabbyWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  extensionID?: string; // extension id of the wallet, will be empty in Workflow, will be filled in runtime
  password?: string; // password of the wallet, default value is "test_password"
};

// ADD_NETWORK_RABBY_WALLET @workflowType
export type IRabbyAddNetworkNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  extensionID?: string; // extension id of the wallet, will be empty in Workflow, will be filled in runtime
  mode?: string; // mode of the network
  chainId?: string; // chain id of the network
  networkName?: string; // name of the network
  rpcUrl?: string; // rpc url of the network
  symbol?: string; // symbol of the network
  blockExplorer?: string; // block explorer of the network
};

// LOGIN_TWITTER @workflowType
export type ILoginTwitterNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  username?: string; // username of the Twitter
  password?: string; // password of the Twitter
};

// CRAWL_TEXT @workflowType
export type ICrawlTextNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  variable?: string; // variable name to store the text

  selectorType?: SELECTOR_TYPE; // type of the selector
  cssSelector?: string; // css selector of the text
  xPathSelector?: string; // xpath selector of the text
};

// SET_ATTRIBUTE @workflowType
export type ISetAttributeNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  variable?: string; // variable name to store the value

  value?: string; // value of the attribute
  mode?: SET_ATTRIBUTE_MODE; // mode of the attribute
  comparedValue?: string; // compared value of the attribute
  listValue?: IAttributeValue[]; // list value of the attribute
};

export type IAttributeValue = {
  targetValue: string;
  value: string;
};

// OPEN_URL @workflowType
export type IOpenURLNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  url?: string; // url to open
};

// FOLLOW_TWITTER @workflowType
export type IFollowTwitterNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: string;
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  accountUrl?: string; // account url to follow
  action?: FOLLOW_TWITTER_ACTION; // action to perform
};

// LIKE_TWITTER @workflowType
export type ILikeTwitterNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  tweetUrl?: string; // tweet url to like
  action?: LIKE_TWITTER_ACTION; // action to perform
};

// RETWEET_TWITTER @workflowType
export type IReTweetTwitterNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  tweetUrl?: string; // tweet url to retweet
  action?: RETEET_TWITTER_ACTION; // action to perform
};

// REPLY_TWITTER @workflowType
export type IReplyTweetTwitterNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: string;
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  tweetUrl?: string; // tweet url to reply
  comment?: string; // comment to reply
};

// SELECT_TOKEN @workflowType
export type ISelectTokenNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  listOption?: ISelectTokenOption[]; // list of token options
  chainType?: CHAIN_TYPE; // chain type
  nodeEndpointGroupId?: number; // node endpoint group id in database
  walletAddress?: string; // wallet address to select token
};
export type ISelectTokenOption = {
  tokenName: string; // name of the token
  tokenAddress: string; // address of the token
  minimumAmount: string; // minimum amount of the token
};

// SELECT_CHAIN @workflowType
export type ISelectChainNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  listOption: ISelectChainOption[]; // list of chain options
  walletAddress?: string; // wallet address to select chain
};
export type ISelectChainOption = {
  tokenName: string; // name of the token
  tokenAddress: string; // address of the token
  minimumAmount: string; // minimum amount of the token
  chainName: string; // name of the chain
  chainType: CHAIN_TYPE; // chain type
  nodeEndpointGroupId: number | null; // node endpoint group id in database
};

// SEND_TELEGRAM @workflowType
export type ISendTelegramNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  message?: string; // message to send
  imageGIF?: string; // image gif to send
  botToken?: string; // bot token to send
  chatId?: string; // chat id to send
};

// RELOAD_PAGE @workflowType
export type IReloadPageNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
};

// RANDOM_ON_OFF @workflowType
export type IRandomOnOffNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node

  truePercentage?: number; // true percentage, how many percentage of the time to be true
};

// GO_BACK @workflowType
export type IGoBackNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string;
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
};

// CLOSE_TAB @workflowType
export type ICloseTabNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  selectedTab?: number; // selected tab index
};

// CLICK @workflowType
export type IClickNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  selectorType?: SELECTOR_TYPE; // type of the selector
  cssSelector?: string; // css selector of the text
  xPathSelector?: string; // xpath selector of the text
  listShadowRoot?: string[]; // list of shadow root
};

// CLICK_EXTENSION @workflowType
export type IClickExtensionNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  text?: string; // text to click
};

// UPLOAD_FILE @workflowType
export type IUploadFileNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  selectorType?: SELECTOR_TYPE; // selector type: CSS or XPath
  cssSelector?: string; // CSS selector of the element to click to trigger the file chooser
  xPathSelector?: string; // XPath selector of the element to click to trigger the file chooser
  filePath?: string; // absolute path to the file to upload
};

// CHECK_ELEMENT_EXIST @workflowType
export type ICheckElementExistNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  selectorType?: SELECTOR_TYPE; // type of the selector
  cssSelector?: string; // css selector of the text
  xPathSelector?: string; // xpath selector of the text
  variable?: string; // variable name to store the result
};

// GET_WALLET_BALANCE @workflowType
export type IGetWalletBalanceNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  variable?: string; // variable name to store the result

  tokenType?: TOKEN_TYPE; // type of the token
  walletAddress?: string; // wallet address to get the balance
  tokenAddress?: string; // token address to get the balance
  chainType?: CHAIN_TYPE; // chain type to get the balance
  nodeEndpointGroupId?: number; // node endpoint group id in database to get the balance
};

// CONVERT_TOKEN_AMOUNT @workflowType
export type IConvertTokenAmountNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  variable?: string; // variable name to store the result

  tokenType?: TOKEN_TYPE; // type of the token
  tokenAddress?: string; // token address to convert the amount
  rawAmount?: string; // raw amount to convert
  chainType?: CHAIN_TYPE; // chain type to convert the amount
  nodeEndpointGroupId?: number; // node endpoint group id in database to convert the amount
};

// TRANSFER_TOKEN @workflowType
export type ITransferTokenNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  variable?: string; // variable name to store the result

  tokenType?: TOKEN_TYPE; // type of the token
  chainType?: CHAIN_TYPE; // chain type to transfer the token
  privateKey?: string; // private key of wallet
  toAddress?: string; // to address to transfer the token
  tokenAddress?: string; // token address to transfer the token
  amount?: string; // amount to transfer the token
  nodeEndpointGroupId?: number; // node endpoint group id in database to transfer the token
  gasPrice?: string; // gas price to transfer the token
  gasLimit?: string; // gas limit to transfer the token
};

// EVM_APPROVE_REVOKE_TOKEN @workflowType
export type IApproveRevokeEVMNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  variable?: string; // variable name to store the result
  privateKey?: string; // private key of wallet
  spenderAddress?: string; // spender address to approve the token
  tokenAddress?: string; // token address to approve the token
  amount?: string; // amount to approve the token
  isUnlimitedAmount?: boolean; // is unlimited amount to approve the token
  isRevoke?: boolean; // is revoke the approval
  nodeEndpointGroupId?: number; // node endpoint group id in database to approve the token
  gasPrice?: string; // gas price to approve the token
};

// SWAP_UNISWAP @workflowType
export type ISwapUniswapNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // type of the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error

  variable?: string; // variable name to store the result
  privateKey?: string; // private key of wallet
  swapInput?: ISwapEVMInput; // input data to swap the token
  isUniswap: boolean; // is uniswap to swap the token
  isPancakeSwap: boolean; // is pancakeswap to swap the token
  nodeEndpointGroupId?: number; // node endpoint group id in database to swap the token
  numberOfTrasaction?: number; // number of transaction to swap the token
};
export type ISwapEVMInput = {
  chainId: number; // chain id to swap the token
  poolAddress: string; // pool address or pool ID (bytes32 for Infinity CL/Bin pools)
  inputTokenAddress: string; // input token address to swap the token
  isInputNativeToken: boolean; // is input native token to swap the token
  inputTokenDecimal: number; // input token decimal to swap the token
  outputTokenAddress: string; // output token address to swap the token
  isOutputNativeToken: boolean; // is output native token to swap the token
  outputTokenDecimal: number; // output token decimal to swap the token
  amount: string; // amount to swap the token
  poolType?: POOL_TYPE; // pool type to swap the token, pool type can be Uniswap or Pancakeswap
  slippage: number; // slippage to swap the token
  priceImpact: number; // price impact to swap the token
  dealineInSecond: number; // dealine in second to swap the token

  gasLimit: ethers.BigNumber; // gas limit to swap the token
  isUseCustomGasLimit: boolean; // is use custom gas limit to swap the token
  transactionType: EVM_TRANSACTION_TYPE; // transaction type to swap the token, transaction type can be LEGACY or EIP_1559, default is "LEGACY"
  maxFeePerGas?: ethers.BigNumber; // max fee per gas to swap the token
  maxPriorityFeePerGas?: ethers.BigNumber; // max priority fee per gas to swap the token
  gasPrice?: ethers.BigNumber; // gas price to swap the token
  isUseCustomGasPrice: boolean; // is use custom gas price to swap the token
  shouldWaitTransactionComfirmed: boolean; // should wait transaction comfirmed to swap the token
};

// SWAP_KYBERSWAP @workflowType
export type ISwapKyberswapNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to swap the token
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error
  variable?: string; // variable name to store the result

  privateKey?: string; // private key to wallet
  swapInput?: ISwapKyberswapInput; // input data to swap the token
  nodeEndpointGroupId?: number; // node endpoint group id in database to swap the token
  numberOfTrasaction?: number; // number of transaction to swap the token
};
export type ISwapKyberswapInput = {
  chainKey: KYBERSWAP_CHAIN_KEY; // chain key to swap the token
  inputTokenAddress: string; // input token address to swap the token
  isInputNativeToken: boolean; // is input native token to swap the token
  inputTokenDecimal: number; // input token decimal to swap the token
  outputTokenAddress: string; // output token address to swap the token
  isOutputNativeToken: boolean; // is output native token to swap the token
  outputTokenDecimal: number; // output token decimal to swap the token
  amount: string; // amount to swap the token
  slippage: number; // slippage to swap the token
  priceImpact: number; // price impact to swap the token
  dealineInSecond: number; // dealine in second to swap the token

  gasLimit: ethers.BigNumber; // gas limit to swap the token
  isUseCustomGasLimit: boolean; // is use custom gas limit to swap the token
  transactionType: EVM_TRANSACTION_TYPE; // transaction type to swap the token, transaction type can be LEGACY or EIP_1559, default is "LEGACY"
  maxFeePerGas?: ethers.BigNumber; // max fee per gas to swap the token
  maxPriorityFeePerGas?: ethers.BigNumber; // max priority fee per gas to swap the token
  gasPrice?: ethers.BigNumber; // gas price to swap the token
  isUseCustomGasPrice: boolean; // is use custom gas price to swap the token
  shouldWaitTransactionComfirmed: boolean; // should wait transaction comfirmed to swap the token
  includedSources: string; // included sources to swap the token, will be empty as default, user need to input the value manually
  excludedSources: string; // excluded sources to swap the token, will be empty as default, user need to input the value manually
};

// SWAP_JUPITER @workflowType
export type ISwapJupiterNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to swap the token
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  privateKey?: string; // private key of wallet
  swapInput?: IJupiterSwapInput; // input data to swap the token
  nodeEndpointGroupId?: number; // node endpoint group id in database to swap the token
  numberOfTrasaction?: number; // number of transaction to swap the token
};

// SWAP_DFLOW @workflowType
export type ISwapDflowNodeConfig = ISwapJupiterNodeConfig;

export type IJupiterSwapInput = {
  inputTokenAddress: string; // input token address to swap the token
  inputTokenDecimals: number; // input token decimals to swap the token
  outputTokenAddress: string; // output token address to swap the token
  amount: string; // amount to swap the token
  slippagePercentage: number; // slippage percentage to swap the token
  maxPriceImpactPercentage: number; // max price impact percentage to swap the token
  dynamicSlippage: boolean; // dynamic slippage to swap the token
  pritorityFeeMicroLamport: number; // pritority fee micro lamport to swap the token
  shouldWaitTransactionComfirmed: boolean; // should wait transaction comfirmed to swap the token
};

// SWAP_CETUS @workflowType
export type ISwapCetusNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to swap the token
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  privateKey?: string; // private key of wallet
  swapInput?: ICetusSwapInput; // input data to swap the token
  nodeEndpointGroupId?: number; // node endpoint group id in database to swap the token
  numberOfTrasaction?: number; // number of transaction to swap the token
};
export type ICetusSwapInput = {
  poolAddress: string; // pool address to swap the token
  inputTokenAddress: string; // input token address to swap the token
  outputTokenAddress: string; // output token address to swap the token
  slippagePercentage: number; // slippage percentage to swap the token
  priceImpactPercentage: number; // price impact percentage to swap the token
  amount: string; // amount to swap the token
  shouldWaitTransactionComfirmed: boolean; // should wait transaction comfirmed to swap the token
  gasPrice: number; // gas price to swap the token
};

// EXECUTE_TRANSACTION @workflowType
export type IExecuteTransactionNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to execute the transaction
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  chainType?: CHAIN_TYPE; // chain type to execute the transaction, default is EVM
  privateKey?: string; // private key of wallet
  toAddress?: string; // to address (EVM only)
  transactionData: string; // transaction data: hex for EVM, base64 for Solana
  transactionValue?: string; // transaction value in wei (EVM only)
  nodeEndpointGroupId?: number; // node endpoint group id

  shouldWaitTransactionComfirmed?: boolean; // wait for confirmation
  gasPrice?: string; // gas price in gwei (EVM) or compute unit price in microLamports (Solana)
  gasLimit?: string; // gas limit (EVM) or compute unit limit (Solana)

  // EVM-specific fields
  transactionType?: EVM_TRANSACTION_TYPE; // LEGACY or EIP_1559, default LEGACY
  maxFeePerGas?: ethers.BigNumber; // EIP-1559 max fee per gas
  maxPriorityFeePerGas?: ethers.BigNumber; // EIP-1559 max priority fee per gas
};

// GET_TOKEN_PRICE @workflowType
export type IGetTokenPriceNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to get the token price
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  dataSource?: PRICE_DATA_SOURCE; // data source to get the token price
  coingeckoId?: string; // coingecko id to get the token price, if dataSource is COINGECKO
  tokenAddress?: string; // token address to get the token price, if dataSource is DEXSCREENER
  chainType?: CHAIN_TYPE; // chain type to get the token price, if dataSource is DEXSCREENER
  chainId?: number; // chain id to get the token price, if dataSource is DEXSCREENER
};

// CHECK_TOKEN_PRICE @workflowType
export type ICheckTokenPriceNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to check the token price
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  dataSource?: PRICE_DATA_SOURCE; // data source to check the token price
  coingeckoId?: string; // coingecko id to check the token price, if dataSource is COINGECKO
  tokenAddress?: string; // token address to check the token price, if dataSource is DEXSCREENER
  chainType?: CHAIN_TYPE; // chain type to check the token price, if dataSource is DEXSCREENER
  chainId?: number; // chain id to check the token price, if dataSource is DEXSCREENER
  timeFrame: number; // time frame to check the token price, in seconds
  poolInterval: number; // pool interval to check the token price, in seconds
  compareCondition: COMPARISION_EXPRESSION; // compare condition to check the token price
  compareValue: number; // compare value to check the token price
};

// CHECK_MARKETCAP @workflowType
export type ICheckMarketcapNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to check the marketcap
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  dataSource?: PRICE_DATA_SOURCE; // data source to check the marketcap
  coingeckoId?: string; // coingecko id to check the marketcap, if dataSource is COINGECKO
  tokenAddress?: string; // token address to check the marketcap, if dataSource is DEXSCREENER
  chainType?: CHAIN_TYPE; // chain type to check the marketcap, if dataSource is DEXSCREENER
  chainId?: number; // chain id to check the marketcap, if dataSource is DEXSCREENER
  timeFrame: number; // time frame to check the marketcap, in seconds
  poolInterval: number; // pool interval to check the marketcap, in seconds
  compareCondition: COMPARISION_EXPRESSION; // compare condition to check the marketcap
  compareValue: number; // compare value to check the marketcap
};

// GET_GAS_PRICE @workflowType
export type IGetGasPriceNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to get the gas price
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  chainType?: CHAIN_TYPE; // chain type to get the gas price
  nodeEndpointGroupId?: number; // node endpoint group id in database to get the gas price
};

// GET_PRIORITY_FEE @workflowType, only for Solana chain
export type IGetPriorityFeeNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to get the priority fee
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  nodeEndpointGroupId?: number; // node endpoint group id in database to get the priority fee
  accounts: string; // accounts to get the priority fee
};

// GENERATE_VANITY_ADDRESS @workflowType, only for Solana chain
export type IGenerateVanityAddressNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to get the priority fee
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  prefix?: string; // prefix of the vanity address
  suffix?: string; // suffix of the vanity address
  variableToSaveAddress?: string; // variable name to store the address
  variableToSavePrivateKey?: string; // variable name to store the private key
};

// EVM_SNIPE_CONTRACT @workflowType
export type IEVMSnipeContractNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to snipe the contract
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  input?: ISnipeContractInput; // input to snipe the contract
  nodeEndpointGroupId?: number; // node endpoint group id in database to snipe the contract
  isStartFromCurrentBlock?: boolean; // if true, start from the current block
  contractAbi: string; // contract abi to snipe the contract
  eventName: string; // event name to snipe the contract
};
export type ISnipeContractResult = { [key: string]: any };
export type ISnipeContractInput = {
  contractAddress: string; // contract address to snipe the contract
  eventAbi: string; // event abi to snipe the contract
  listNodeEndpoint: string[]; // list node endpoint to snipe the contract, leave as empty, will be filled in runtime
  fromBlock: number; // from block to snipe the contract
  toBlock: number; // to block to snipe the contract
  blockStep: number; // block step to snipe the contract
  confirmationBlock: number; // confirmation block to snipe the contract
  maxEventAge?: number; // in seconds, older events are skipped. Empty: keep all
  listVariable: string[]; // list variable to store the result
  profileMode: CONTRACT_SNIPER_MODE; // profile mode to snipe the contract, default is ONE_EVENT_ALL_PROFILE
};

// EVM_READ_FROM_CONTRACT @workflowType
export type IEVMReadFromContractNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to read from the contract
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  contractAddress?: string; // contract address to read from the contract
  contractAbi: string; // contract abi to read from the contract
  nodeEndpointGroupId?: number; // node endpoint group id in database to read from the contract
  listVariable: string[]; // list variable to store the result
  listInput?: string[]; // list input to read from the contract
  method?: string; // method to read from the contract
};

// EVM_WRITE_TO_CONTRACT @workflowType
export type IEVMWriteContractNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to write to the contract
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  privateKey?: string; // private key of wallet
  contractAddress?: string; // contract address to write to the contract
  contractAbi: string; // contract abi to write to the contract
  nodeEndpointGroupId?: number; // node endpoint group id in database to write to the contract
  listInput?: string[]; // list input to write to the contract
  method?: string; // method to write to the contract
  transactionConfig: ITransactionConfigEVM; // transaction config to write to the contract
};
export type ITransactionConfigEVM = {
  gasLimit: string; // gas limit to write to the contract
  isUseCustomGasLimit: boolean; // if true, use custom gas limit
  transactionType: string; // transaction type to write to the contract
  maxFeePerGas?: string; // max fee per gas to write to the contract
  maxPriorityFeePerGas?: string; // max priority fee per gas to write to the contract
  gasPrice?: string; // gas price to write to the contract
  isUseCustomGasPrice: boolean; // if true, use custom gas price
  shouldWaitTransactionComfirmed: boolean; // if true, wait for the transaction to be confirmed
  nativeTokenAmount: string; // native token amount to write to the contract
};

// SCROLL @workflowType
export type IScrollNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to scroll
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  selectorType?: SELECTOR_TYPE; // selector type to scroll
  cssSelector?: string; // css selector to scroll
  xPathSelector?: string; // xpath selector to scroll
  scrollSelector?: SCROLL_TYPE; // scroll selector to scroll
  scrollDirection?: SCROLL_DIRECTION; // scroll direction to scroll
  yAxis: number; // y axis to scroll
};

// TYPE_TEXT @workflowType
export type ITypeTextNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to type text
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  shouldClearInput?: boolean;
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  selectorType?: SELECTOR_TYPE; // selector type to type text
  cssSelector?: string; // css selector to type text
  xPathSelector?: string; // xpath selector to type text
  content: string; // content to type text
  speed: number; // speed to type text
};

// SELECT_TAB @workflowType
export type ISelectTabNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to select tab
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  selectedTab: number; // selected tab index
};

// IMPORT_METAMASK_WALLET @workflowType
export type IImportMetamaskNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to import metamask wallet
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  seedPhrase?: string; // seed phrase to import metamask wallet
  extensionID?: string; // extension id to import metamask wallet, will be empty in Workflow, will be filled in runtime
  password?: string; // password to import metamask wallet, default value is "test_password"
};

// UNLOCK_METAMASK_WALLET @workflowType
export type IUnlockMetamaskNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to unlock metamask wallet
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  extensionID?: string; // extension id to unlock metamask wallet, will be empty in Workflow, will be filled in runtime
  password?: string; // password to unlock metamask wallet, default value is "test_password"
};

// CONNECT_METAMASK_WALLET @workflowType
export type IConnectMetamaskNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to connect metamask wallet
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
};

// APPROVE_METAMASK_WALLET @workflowType
export type IApproveMetamaskNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to approve metamask wallet
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
};

// CANCEL_METAMASK_WALLET @workflowType
export type ICancelMetamaskNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to cancel metamask wallet
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
};

// CONFIRM_METAMASK_WALLET @workflowType
export type IConfirmMetamaskNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to confirm metamask wallet
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  isCustomGasLimit?: boolean; // if true, use custom gas limit
  isCustomGasPrice?: boolean; // if true, use custom gas price
  gasOption?: METAMASK_GAS_MODE; // gas option to confirm metamask wallet
  gasLimit?: number; // gas limit to confirm metamask wallet
  maxBaseFee?: number; // max base fee to confirm metamask wallet
  priorityFee?: number; // priority fee to confirm metamask wallet
};

// SOLVE_CAPTCHA @workflowType
export type ISolveCaptchaNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to solve captcha
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  captchaType?: CAPTCHA_TYPE; // captcha type to solve captcha
  twoCaptchaAPIKey?: string;
};

// SWITCH_WINDOW @workflowType
export type ISwitchWindowNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to switch window
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  windowType?: WINDOW_TYPE; // window type to switch window
  expectedExtensionID?: string; // internal: only accept popups of this extension
};

// NEW_TAB @workflowType
export type IOpenNewTabNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to open new tab
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onSuccess?: NODE_ACTION; // action to perform when success
  onError?: NODE_ACTION; // action to perform when error occurs
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  url: string; // url to open new tab
};

// LOOP @workflowType
export type ILoopNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to loop
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  loop?: number; // loop count
};

// EXECUTE_CODE @workflowType
export type IExecuteCodeNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to execute code
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  code?: string; // JavaScript code to execute
  useBrowser?: boolean; // is use browser to execute the code
};

// SELECT_WALLET @workflowType
export type ISelectWalletNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to select wallet
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  compareValue?: string; // compared value of the wallet
  fieldName?: string; // field name of the wallet
  walletGroupId?: number; // wallet group id in database
  encryptKey?: string; // secret key, will be empty as default, user need to input the value manually
  mode?: ENCRYPT_MODE; // encrypt mode
};

// CHECK_RESOURCE @workflowType
export type ICheckResourceNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to check resource
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  compareValue?: string; // compared value of the resource
  fieldName?: string; // field name of the resource
  resourceGroupId?: number; // resource group id in database
  encryptKey?: string; // secret key, will be empty as default, user need to input the value manually
  mode?: ENCRYPT_MODE; // encrypt mode
};

// HTTP_REQUEST @workflowType
export type IHttpRequestNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to send the request
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  url?: string; // url to send the request
  method?: HTTP_METHOD; // method to send the request
  headers?: IKeyValue[]; // headers to send the request
  params?: IKeyValue[]; // parameters to send the request
  requestBody?: string; // request body to send the request
  extractResponseCode?: string; // Javascript code to extract response code from the response
};

// STOP_WORKFLOW @workflowType
export type IStopWorkflowNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to stop the workflow
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
};

// CLAIM_CREATOR_FEE_PUMPFUN @workflowType
export type IClaimCreatorFeePumpfunNodeConfig = Pick<
  ILaunchTokenPumpfunNodeConfig,
  | "workflowType"
  | "status"
  | "name"
  | "onError"
  | "onSuccess"
  | "sleep"
  | "timeout"
  | "retry"
  | "maxConcurrency"
  | "skipSetting"
  | "alertTelegramWhenError"
  | "unitLimit"
  | "unitPrice"
  | "nodeEndpointGroupId"
  | "privateKey"
  | "variableTxHash"
> & {
  minClaimAmountSol?: string; // no claim when the creator vault has less than this
  variableAmount?: string; // variable name to store the claimed SOL
};

// LAUNCH_TOKEN_PUMPFUN @workflowType
export type ILaunchTokenPumpfunNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to launch token pumpfun
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  tokenName?: string; // name of the token
  symbol?: string; // symbol of the token
  description?: string; // description of the token
  imageUrl?: string; // url of image, local file or http url
  twitter?: string; // twitter of the token
  telegram?: string; // telegram of the token
  website?: string; // website of the token
  buyAmountSol?: string; // amount of SOL to buy the token
  unitLimit?: string; // gas limit
  unitPrice?: string; // gas price in microLamports
  nodeEndpointGroupId?: number; // node endpoint group id in database to launch token pumpfun;
  privateKey?: string; // private key of wallet
  variableTxHash?: string; // variable name to store the transaction hash
  variableTokenAddress?: string; // variable name to store the token address
  vanityAddressPrivateKey?: string; // private key of vanity address
  enableCashback?: boolean; // enable Pump.fun trader cashback for this token
};

export enum RUN_AGENT_OUTPUT_FORMAT {
  TEXT = "text",
  JSON = "json",
}

export enum OPENAI_IMAGE_SIZE {
  SIZE_1024_1024 = "1024x1024",
  SIZE_1024_1536 = "1024x1536",
  SIZE_1536_1024 = "1536x1024",
}
export enum OPENAI_IMAGE_QUALITY {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  AUTO = "auto",
}

export enum GOOGLE_IMAGE_ASPECT_RATIO {
  SQUARE = "1:1",
  PORTRAIT_3_4 = "3:4",
  LANDSCAPE_4_3 = "4:3",
  PORTRAIT_9_16 = "9:16",
  LANDSCAPE_16_9 = "16:9",
}

export type IGenerateImageNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to launch token pumpfun
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable?: string; // variable name to store the result

  prompt: string; // prompt to use
  model?: string; // model to use
  folderPath: string; // folder path to save the image
  fileName: string; // file name to save the image
  provider?: LLMProvider; // image provider (openai or gemini)
  // OpenAI-specific
  size?: OPENAI_IMAGE_SIZE; // size of the image
  quality?: OPENAI_IMAGE_QUALITY; // quality of the image
  // Google-specific
  aspectRatio?: GOOGLE_IMAGE_ASPECT_RATIO; // aspect ratio of the image
};

export type IRunAgentNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to run agent
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs
  variable: string; // variable name to store the result
  agentProfileId?: number; // agent profile id to use
  promptTemplate: string; // prompt template to use
  outputFormat?: RUN_AGENT_OUTPUT_FORMAT; // output format to use
};

export type IDebateNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to run debate
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  variable: string; // variable name to store the result
  topic: string; // topic to debate
  rounds: number; // number of rounds to run
  agentAProfileId?: number; // agent A profile id to use
  agentAPersona: string; // persona of the agent A
  agentBProfileId?: number; // agent B profile id to use
  agentBPersona: string; // persona of the agent B
  judgeAgentProfileId?: number; // judge agent profile id to use
  judgePrompt: string; // prompt to use for the judge
  includeTranscript?: boolean; // include transcript in the output
};

// CHECKPOINT @workflowType
export type ICheckpointNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to write to checkpoint
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  onError?: NODE_ACTION; // action to perform when error occurs
  onSuccess?: NODE_ACTION; // action to perform when success
  sleep: number; // sleep time between each node
  timeout?: number; // timeout for the node
  retry?: number; // number of retries on failure
  maxConcurrency?: number; // max concurrent threads for this node
  skipSetting?: ISkipSetting; // skip setting for the node
  alertTelegramWhenError?: boolean; // alert telegram when error occurs

  variableName: string; // existing variable key to update
  value: string; // value to write
};

export type IFakeProfile = IWorkflowVariable[];
export type IGenerateProfileNodeConfig = {
  workflowType?: WORKFLOW_TYPE; // workflow type to generate profile
  status?: NODE_STATUS; // status of the node
  name: string; // name of the node
  sleep: number; // sleep time between each node
  maxConcurrency?: number; // max concurrent threads for this node

  listProfile: IFakeProfile[]; // list of fake profiles to generate
};

// Preference
export type IPreference = {
  id?: number;
  nodeBlackList?: string[];
  chatIdTelegram?: number;
  isTelegramOn?: boolean;
  botTokenTelegram?: string;
  hideMinimap?: boolean;
  deviceId?: string;
  isChromeDownloaded?: boolean;
  isSetupDone?: boolean; // the welcome page is finished or skipped
  defaultMaxBrowsers?: number; // based on the RAM, not stored
  isStopAllSchedule?: boolean;
  isStopAllAgentTask?: boolean;
  dayResetJobStatus?: number;
  maxLogAge?: number;
  maxHistoryLogAge?: number;
  customChromePath?: string;
  maxConcurrentWorkflows?: number;
  maxBrowsers?: number; // empty: based on the RAM
  maxBackgroundAgents?: number;
  openAIApiKey?: string;
  anthropicApiKey?: string;
  googleGeminiApiKey?: string;
  openAIModel?: string;
  anthropicModel?: string;
  googleGeminiModel?: string;
  openAIBackgroundModel?: string;
  anthropicBackgroundModel?: string;
  googleGeminiBackgroundModel?: string;
  openRouterApiKey?: string;
  openRouterModel?: string;
  ollamaBaseUrl?: string;
  ollamaModel?: string;
  jupiterApiKeys?: string[];
  dflowApiKeys?: string[];
  tavilyApiKey?: string;
  exaApiKey?: string;
  masterPasswordVerifier?: string;
  disabledTools?: string[];
  isMcpServerOn?: boolean;
  mcpServerPort?: number;
  isScreenCaptureProtectionOn?: boolean;
  useClaudeCLI?: boolean;
  useCodexCLI?: boolean;
};

export type IMcpToken = {
  id?: number;
  name?: string;
  tokenHash?: string;
  createAt?: number;
  updateAt?: number;
};

export type IMcpConnection = {
  tokenId: number;
  tokenName: string;
  connectedAt: number;
  clientInfo?: string;
};

// Dashboard relationship graph
export type IGraphNodeType =
  | "WALLET"
  | "WALLET_GROUP"
  | "CAMPAIGN"
  | "WORKFLOW"
  | "AGENT"
  | "AGENT_TASK"
  | "SCHEDULE"
  | "MCP_SERVER"
  | "AGENT_SKILL";

export type IGraphNode = {
  id: string;
  type: IGraphNodeType;
  label: string;
  meta?: Record<string, any>;
};

export type IGraphEdgeType =
  | "MEMBER_OF"
  | "USES_WALLET_GROUP"
  | "RUNS_WORKFLOW"
  | "TRIGGERED_BY"
  | "EXECUTES_TASK"
  | "USES_MCP_SERVER"
  | "USES_SKILL";

export type IGraphEdge = {
  source: string;
  target: string;
  type: IGraphEdgeType;
  weight?: number;
  meta?: Record<string, any>;
};

export type IRelationshipGraphData = {
  nodes: IGraphNode[];
  edges: IGraphEdge[];
};

export type IFolder = {
  name: string;
  path: string;
  lastEdit: number;
  size: number;
  profileName?: string; // only for the browser folder of a campaign profile
  campaignName?: string;
  isWithoutProfile?: boolean; // its campaign profile was deleted
};

export type IFile = {
  path: string;
  size: number;
};

export type IProfileProxy = {
  isUseProxy?: boolean;
  proxy?: IStaticProxy;
};

export enum ScheduleStepTargetType {
  WORKFLOW = "WORKFLOW",
  PIPELINE = "PIPELINE",
}

export type IScheduleStep = {
  id?: number;
  scheduleId?: number;
  order?: number;
  targetType?: ScheduleStepTargetType;
  targetId?: number;
  targetWorkflow?: IWorkflow;
  targetPipeline?: IPipeline;
  campaignId?: number | null;
  campaign?: ICampaign;
  isEnabled?: boolean;
  createAt?: number;
  updateAt?: number;

  // virtual — not stored in DB, merged at read time
  lastLog?: IRunSummary;
};

export type ISchedule = {
  id?: number;
  name?: string;
  note?: string;
  isActive?: boolean;
  isCompleted?: boolean;
  isRunning?: boolean;
  lastEndTime?: number;
  listStep?: IScheduleStep[];
  createAt?: number;
  updateAt?: number;

  repeat?: string;
  repeatPerDay?: string;
  durationBetweenRun?: number;
  startTime?: number;
  cronExpr?: string | null;
  isPaused?: boolean;
  lastStartedAt?: number;
  nextRunAt?: number; // when it runs next, not stored in DB
  lastRun?: IRunSummary; // newest of recentExecutions, not stored in DB
  recentExecutions?: IPipelineExecution[]; // last N executions, not stored in DB
};

export enum PipelineOnStepFailure {
  STOP = "STOP",
  CONTINUE = "CONTINUE",
}

export type IPipeline = {
  id?: number;
  name?: string;
  note?: string;
  isRunning?: boolean;
  lastStartedAt?: number;
  lastRun?: IRunSummary; // latest run on any campaign, on Campaign.listPipeline: latest run on that campaign
  recentExecutions?: IPipelineExecution[]; // last N executions, oldest first, not stored in DB
  listStep?: IPipelineStep[];
  listSchedule?: ISchedule[]; // schedules that target this pipeline, not stored on the row
  listCampaign?: ICampaign[]; // campaigns this pipeline is linked to (id, name, note only), not stored on the row
  createAt?: number;
  updateAt?: number;
};

export type IPipelineStep = {
  id?: number;
  type?: StepType;
  pipelineId?: number;
  pipeline?: IPipeline;
  isEnabled?: boolean;
  order?: number;
  onStepFailure?: PipelineOnStepFailure; // if this step fails: stop the pipeline, or continue to the next step
  createAt?: number;
  updateAt?: number;

  // workflow job
  workflowId?: number | null;
  workflow?: IWorkflow;
  campaignId?: number | null; // run-time only — supplied when the pipeline runs, never stored on the step
  encryptKey?: string; // input only: plaintext value sent to backend, never returned from backend
  hasEncryptKey?: boolean; // output only: indicates whether an encryptKey is stored in DB
  timeout?: number;

  // agent job
  prompt?: string;
  notifyPlatform?: string;
  notifyOnlyIfAgentSays?: boolean;
  toolContextJson?: string;
  useOutputFromPrev?: boolean; // If true, the previous job's result is injected as context into this job's prompt
  conditionType?: StepConditionType;
  conditionPrompt?: string;
  llmProvider?: string; // LLM provider to use when running this job (defaults to CLAUDE)
  memoryFileKey?: string; // Custom filename key for the agent's isolated memory file (AGENT_<memoryFileKey>.md). Defaults to the step's id
  agentProfileId?: number | null; // If set, this agent job runs using the named agent profile config
  handoffToNext?: boolean; // If true, session (FlowProfiles + browsers) is passed to the next job instead of being destroyed

  // virtual — not stored in DB, merged at read time
  lastLog?: IPipelineExecutionStep;
};

export interface IHandoffSession {
  id: string; // the session's own id. Profiles waiting between two jobs are marked with it, so no other run takes them
  handoffFlowProfile: (
    profileId: number,
    flowProfile: IFlowProfile,
    mapSecret: Map<string, string>, // wallet keys, they are never in a FlowProfile
  ) => void;
  takeFlowProfile: () => IFlowProfile | null; // a profile the previous job handed off
  takeSecrets: (profileId: number) => Map<string, string> | undefined;
  hasReadyProfile: () => boolean; // profiles wait for the next job
  commitHandoff: () => void; // job ended, profiles it handed off become available to the next job
  destroy: () => Promise<void>; // closes browsers, increments rounds, cleans up
  saveSimulator: (profileId: number, simulator: ISimulator) => void;
  takeSimulator: (profileId: number) => Promise<ISimulator | null>; // the caller owns the browser now
  saveClosedBrowserFolder: (profileId: number, profileName: string) => void;
  // The browser of this profile was closed. Returns its folder, so a new browser can open in it
  takeClosedBrowserFolder: (profileId: number) => string | undefined;
}

export enum AgentTaskExecutionStatus {
  RUNNING = "RUNNING",
  DONE = "DONE",
  FAILED = "FAILED",
  PAUSED = "PAUSED",
  CANCELLED = "CANCELLED",
  INTERRUPTED = "INTERRUPTED",
}

export type IAgentTaskExecution = {
  id?: number;
  taskId?: number;
  task?: IAgentTask;
  agentProfileId?: number | null;
  attempt?: number;
  status?: AgentTaskExecutionStatus;
  result?: string;
  errorMessage?: string;
  toolCalls?: string; // JSON, same shape as toolCallSequence
  isTruncated?: boolean;
  startedAt?: number;
  finishedAt?: number;
  createAt?: number;
  updateAt?: number;
};

/**
 * What one agent did in the "Run agent" nodes of one workflow run, in one hour.
 * Example: 20 profiles ran the Trader between 15:00 and 15:59 -> total 20
 */
export type IWorkflowAgentRun = {
  agentProfileId: number;
  hourStart: number;
  total: number;
  failed: number;
  listTool: { toolName: string; total: number; failed: number }[];
};

export type IWorkflowAgentHistory = {
  execution: IPipelineExecution;
  total: number;
  failed: number;
};

export type IAgentHistoryItem = {
  key: string;
  kind: "task" | "pipelineStep" | "workflow";
  createAt: number;
  taskExecution?: IAgentTaskExecution;
  step?: IPipelineExecutionStep;
  workflowAgent?: IWorkflowAgentHistory;
};

export type IAgentHistoryResponse = {
  items: IAgentHistoryItem[];
  nextCursor?: number; // createAt of the last item
};

export type IRunSummary = {
  status?: AgentScheduleStatus;
  startedAt?: number;
  finishedAt?: number;
  result?: string;
  errorMessage?: string;
  profileTotal?: number | null; // null when the step has no profiles, e.g. an agent step
  profileSuccess?: number | null;
};

export enum PipelineExecutionTrigger {
  SCHEDULE = "schedule", // a schedule fired
  MANUAL = "manual", // Run Now on the Pipeline page, or the play button on a campaign
  RERUN = "rerun", // Re-run clicked in History
}

export type IPipelineExecution = {
  id?: number;
  pipelineId?: number | null;
  pipeline?: IPipeline;
  workflowId?: number | null;
  workflow?: IWorkflow;
  campaignId?: number | null;
  campaign?: ICampaign;
  triggerType?: PipelineExecutionTrigger;
  scheduleId?: number | null;
  schedule?: ISchedule;
  scheduleStepId?: number | null;
  status?: AgentScheduleStatus;
  skipReason?: string;
  errorMessage?: string;
  listStep?: IPipelineExecutionStep[];
  profileTotal?: number;
  profileSuccess?: number;
  startedAt?: number;
  finishedAt?: number;
  createAt?: number;
  updateAt?: number;
};

// one time a schedule ran, all its steps together
export type IScheduleRun = {
  scheduleId: number;
  status: AgentScheduleStatus;
  startedAt: number;
  finishedAt?: number;
  errorMessage?: string; // or why it was skipped
};

export type IScheduleRunHistory = {
  startTime: number;
  listRun: IScheduleRun[];
};

// the next workflow or pipeline a schedule will start
export type INextRun = {
  runAt: number;
  targetId: number;
  targetName: string;
  scheduleId: number;
  scheduleName: string;
};

export type IRunDay = { date: number; success: number; failed: number };

export type IWorkflowRunStats = {
  listDay: IRunDay[];
  profileTotal: number;
  profileSuccess: number;
};

export type IWorkflowStats = IWorkflowRunStats & {
  nextRun: INextRun | null;
  isScheduleStopped: boolean;
};

export type IFailingSchedule = {
  scheduleId: number;
  scheduleName: string;
  failed: number;
  total: number;
};

export type IScheduleRunStats = {
  listDay: IRunDay[];
  failingSchedule: IFailingSchedule | null; // the schedule that failed most in the last 7 days
};

export type IRunningSchedule = {
  scheduleId: number;
  scheduleName: string;
  startedAt: number;
  isWaiting: boolean; // its workflow waits in the queue
};

export type INextSchedule = {
  runAt: number;
  scheduleId: number;
  scheduleName: string;
};

export type IScheduleStats = IScheduleRunStats & {
  listRunning: IRunningSchedule[];
  nextSchedule: INextSchedule | null;
  pausedCount: number;
  isScheduleStopped: boolean;
};

export type IFailingStep = {
  pipelineId: number;
  pipelineName: string;
  stepName: string; // workflow name or the prompt of an agent step
  failed: number;
  total: number;
};

export type IPipelineRunStats = {
  listDay: IRunDay[];
  failingStep: IFailingStep | null; // the step that failed most in the last 7 days
};

export type IRunningPipeline = {
  pipelineExecutionId: number;
  pipelineId: number;
  pipelineName: string;
  startedAt: number;
  stepIndex?: number;
  totalSteps?: number;
  isWaiting: boolean; // its workflow waits in the queue
};

export type IPipelineStats = IPipelineRunStats & {
  listRunning: IRunningPipeline[];
  nextRun: INextRun | null;
  isScheduleStopped: boolean;
};

// a workflow or a pipeline that runs or waits now. A workflow inside a pipeline is not listed
export type IRunningItem = {
  key: string;
  name: string;
  startedAt: number;
  isWaiting: boolean;
  workflowId?: number;
  pipelineExecutionId?: number;
};

export enum FailureType {
  PIPELINE_FAILED = "PIPELINE_FAILED",
  WORKFLOW_FAILED = "WORKFLOW_FAILED",
  AGENT_TASK_FAILED = "AGENT_TASK_FAILED",
}

export type IFailureItem = {
  type: FailureType;
  id: number; // id of the run or the agent task
  name: string;
  campaignName?: string;
  errorMessage?: string;
  time?: number;
};

export type IDashboardStats = {
  listDay: IRunDay[];
  pipelineRunCount: number; // the other runs in listDay are workflows
  listRunning: IRunningItem[];
  nextSchedule: INextSchedule | null;
  pausedCount: number;
  isScheduleStopped: boolean;
  walletActivity: IWalletActivityStats;
  walletCount: IWalletCount;
  listFailure: IFailureItem[];
};

// what the user already has, for the welcome page
export type ISetupStatus = {
  lastWorkflowId: number | null;
  hasWorkflowRun: boolean;
  lastProfileGroupId: number | null;
  hasProfile: boolean;
  hasReadyCampaign: boolean; // has a profile group, and a workflow or a pipeline
  incompleteCampaignId: number | null; // has a profile group, but nothing to run
  lastWalletGroupId: number | null;
  hasWallet: boolean;
};

export enum ProfileOutcome {
  SUCCESS = "SUCCESS",
  FAILED = "FAILED",
  SKIPPED = "SKIPPED", // turned off by Random On/Off
  CANCELLED = "CANCELLED", // the run was stopped
}

export type IPipelineExecutionStep = {
  id?: number;
  pipelineExecutionId?: number;
  pipelineExecution?: IPipelineExecution;
  pipelineStepId?: number | null;
  pipelineStep?: IPipelineStep;
  stepType?: StepType;
  workflowId?: number | null;
  workflow?: IWorkflow;
  campaignId?: number | null;
  status?: AgentScheduleStatus;
  result?: string;
  errorMessage?: string;
  outputs?: string; // JSON of the named outputs this step produced, truncated
  profileTotal?: number | null;
  profileSuccess?: number | null;
  profileFailed?: number | null;
  toolCalls?: string; // JSON, same shape as toolCallSequence, agent steps only
  isTruncated?: boolean;
  startedAt?: number;
  finishedAt?: number;
  createAt?: number;
  updateAt?: number;
};

export type ISorter = {
  field: string;
  order: string;
};

export type ColumnConfig = {
  isSecret?: boolean; // the encrypt switch of the resource column is on
  variable: string | null | undefined;
  dataIndex: string | null | undefined;
  title: string | null | undefined;
  width?: number;
};

export type IRunningWorkflow = {
  runId: string; // every run has its own id, also a manual one
  campaignId: number; // 0 when it runs without a campaign
  workflowId: number;
  campaignName?: string;
  workflowName?: string;
  workflowNote?: string;
  startedAt: number;
  pipelineExecutionId?: number;
  pipelineId?: number;
  pipelineStepId?: number;
  scheduleId?: number;
  isWaiting?: boolean; // in the queue: another run works on its campaign, or "Max concurrent workflows" is reached
  isPaused?: boolean; // the user pressed Pause
  waitingBrowserCount?: number; // profiles that wait for a free browser slot
};

export type IKeyValue = {
  key: string;
  value: string;
};

export type IDeleteDependency = {
  listCampaign: ICampaign[];
  listProfileGroup: IProfileGroup[];
};

export type ICampaignProfileColumn = {
  variable?: string;
  label?: string;
  fieldName: string;
  value?: string;
};

export enum MCPServerStatus {
  CONNECTED = "connected",
  DISCONNECTED = "disconnected",
  ERROR = "error",
}

export type IMcpServer = {
  id?: number;
  name: string;
  description?: string;
  config?: string;
  commandOrUrl?: string;
  isEnabled: boolean;
  status?: MCPServerStatus;
  lastError?: string;
  toolsCount?: number;
  disabledTools?: string[];
  createAt?: number;
  updateAt?: number;
};

export type IAgentSkill = {
  id?: number;
  name: string;
  description?: string;
  folderName?: string;
  isEnabled: boolean;
  createAt?: number;
  updateAt?: number;
  filePath?: string;
};

export type IAgentSetting = {
  chainKey: string;
  nodeEndpointGroupId: number | null;
  campaignId: number | null;
  selectedProfileIds: number[];
  isAllWallet: boolean;
  tokenAddress?: string | null;
};

export type IGeneralSetting = {
  nodeBlackList?: string[];
  hideMinimap?: boolean;
  deviceId?: string;
  isStopAllSchedule?: boolean;
  isStopAllAgentTask?: boolean;
  dayResetJobStatus?: number;
  maxLogAge?: number;
  maxHistoryLogAge?: number;
  customChromePath?: string;
  maxConcurrentWorkflows?: number;
  maxBrowsers?: number; // empty: based on the RAM
  maxBackgroundAgents?: number;
  isScreenCaptureProtectionOn?: boolean;
  isSetupDone?: boolean;
};

export type ILlmSetting = {
  openAIApiKey?: string;
  anthropicApiKey?: string;
  googleGeminiApiKey?: string;
  openAIModel?: string;
  anthropicModel?: string;
  googleGeminiModel?: string;
  openAIBackgroundModel?: string;
  anthropicBackgroundModel?: string;
  googleGeminiBackgroundModel?: string;
  openRouterApiKey?: string;
  openRouterModel?: string;
  ollamaBaseUrl?: string;
  ollamaModel?: string;
  tavilyApiKey?: string;
  exaApiKey?: string;
  llmProvider?: string;
  disabledTools?: string[];
  isMcpServerOn?: boolean;
  mcpServerPort?: number;
  useClaudeCLI?: boolean;
  useCodexCLI?: boolean;
};

export type IDexSetting = {
  jupiterApiKeys?: string[];
  dflowApiKeys?: string[];
};

export type ITelegramSetting = {
  chatIdTelegram?: number;
  isTelegramOn?: boolean;
  botTokenTelegram?: string;
};

export type IMasterPasswordSetting = {
  masterPasswordVerifier?: string;
};

export type IMcpTokenSetting = {
  tokenHash: string;
};

export type ISetting = {
  id?: number;
  name: string;
  type: string;
  data: string;
  scopeId?: number | null;
  createAt?: number;
  updateAt?: number;
  // parsed fields — populated by formatSetting, never stored in DB
  agentSetting?: IAgentSetting;
  workflowGlobalVariable?: IWorkflowVariable;
  generalSetting?: IGeneralSetting;
  llmSetting?: ILlmSetting;
  dexSetting?: IDexSetting;
  telegramSetting?: ITelegramSetting;
  masterPasswordSetting?: IMasterPasswordSetting;
  mcpTokenSetting?: IMcpTokenSetting;
};

export enum SETTING_TYPE {
  AGENT_PRESET = "AGENT_PRESET",
  WORKFLOW_GLOBAL_VARIABLE = "WORKFLOW_GLOBAL_VARIABLE",
  GENERAL_SETTING = "GENERAL_SETTING",
  LLM_SETTING = "LLM_SETTING",
  DEX_SETTING = "DEX_SETTING",
  TELEGRAM_SETTING = "TELEGRAM_SETTING",
  MASTER_PASSWORD_SETTING = "MASTER_PASSWORD_SETTING",
  MCP_TOKEN = "MCP_TOKEN",
}

export enum AgentTaskStatus {
  INIT = "INIT",
  IN_PROGRESS = "IN_PROGRESS",
  PAUSED = "PAUSED",
  DONE = "DONE",
  FAILED = "FAILED",
  EXPIRED = "EXPIRED",
  CANCELLED = "CANCELLED",
}

export enum TodoItemStatus {
  COMPLETED = "completed",
  IN_PROGRESS = "in_progress",
  PENDING = "pending",
  ERROR = "error",
}

export enum AgentTaskPriority {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  URGENT = "URGENT",
}

export enum AgentTaskCreatorType {
  USER = "USER",
  AGENT = "AGENT",
  MCP = "MCP",
}

export enum AgentTaskSource {
  INTERNAL = "INTERNAL",
  PUBLIC = "PUBLIC",
}

export enum AgentRunType {
  AGENT_CHAT = "AGENT_CHAT",
  WORKFLOW_AGENT = "WORKFLOW_AGENT",
  AGENT_TASK = "AGENT_TASK",
  SCHEDULED_AGENT = "SCHEDULED_AGENT",
}

export enum AgentRunStatus {
  RUNNING = "RUNNING",
  WAITING_FOR_USER = "WAITING_FOR_USER",
}

export enum AgentStopReason {
  USER = "USER",
  TIMEOUT = "TIMEOUT",
  PAUSE = "PAUSE",
  SHUTDOWN = "SHUTDOWN",
}

// what can happen to an agent task, see service/agentTask/rule.ts
export enum AgentTaskAction {
  PLAY = "PLAY",
  RETRY = "RETRY",
  PAUSE = "PAUSE",
  CANCEL = "CANCEL",
  MARK_DONE = "MARK_DONE",
  MARK_FAILED = "MARK_FAILED",
  EXPIRE = "EXPIRE", // the due date passed
  INTERRUPT = "INTERRUPT", // the switch was turned off, the app was closed, the agent was deleted
  START = "START", // an agent takes the task
  RELEASE = "RELEASE", // the agent gives it back, it did nothing yet
  AGENT_DONE = "AGENT_DONE",
  AGENT_FAILED = "AGENT_FAILED",
}

export type IAgentTask = {
  id?: number;
  title: string;
  description?: string;
  status?: AgentTaskStatus;
  priority?: AgentTaskPriority;
  source?: AgentTaskSource;
  assignedAgentId?: number;
  assignedAgent?: IAgentProfile;
  creatorType?: AgentTaskCreatorType;
  creatorAgentId?: number;
  creatorAgent?: IAgentProfile;
  scheduledAt?: number;
  dueAt?: number;
  ttlSeconds?: number;
  timeout?: number;
  metadata?: Record<string, any>;
  result?: Record<string, any>;
  errorMessage?: string;
  retryCount?: number;
  maxRetries?: number;
  claimedAt?: number;
  startedAt?: number;
  completedAt?: number;
  cancelledAt?: number;
  isPinned?: boolean;
  createAt?: number;
  updateAt?: number;
};

// null clears the old value, undefined keeps it
export type IAgentTaskChange = {
  [Key in keyof IAgentTask]?: IAgentTask[Key] | null;
};

export type IAgentTaskFilter = {
  keyword?: string;
  priority?: AgentTaskPriority | null;
  assignedAgentId?: number | null;
};

export type IAgentTaskColumnRequest = {
  key: AgentTaskStatus; // e.g. INIT for the "To do" column
  listStatus: AgentTaskStatus[]; // e.g. [INIT, PAUSED]
  limit: number;
};

export type IAgentTaskColumn = {
  listTask: IAgentTask[]; // only the first @limit tasks
  matchCount: number; // all tasks that match the filter
  totalCount: number; // all tasks, without the filter
};

export type IAgentTaskBoard = {
  column: Record<string, IAgentTaskColumn>;
  runningCount: Record<number, number>; // agent id -> running tasks
};

export type IAgentProfile = {
  id?: number;
  name: string;
  description?: string;
  llmProvider?: string;
  llmModel?: string;
  systemPrompt?: string;
  allowedBaseTools?: string[];
  allowedMcpServerIds?: number[];
  allowedSkillIds?: number[];
  allowedSubAgentIds?: number[];
  isAgentInteractionEnabled?: boolean;
  isMainAgent?: boolean;
  isWorkflowAgent?: boolean;
  isActive?: boolean;
  maxConcurrentTasks?: number;
  // Execution context
  chainKey?: string;
  nodeEndpointGroupId?: number;
  campaignId?: number;
  campaign?: ICampaign;
  profileIds?: number[];
  isAllWallet?: boolean;
  encryptKey?: string; // input only: plaintext value sent to backend, never returned from backend
  hasEncryptKey?: boolean; // output only: indicates whether an encryptKey is stored in DB
  taskCount?: number;
  createAt?: number;
  updateAt?: number;
};

export type IAgentProfileListItem = {
  id: number;
  name: string;
  description?: string;
  isMainAgent?: boolean;
  lastMessage: { content: string; timestamp: number; role: string } | null;
};

// what the user picked for one chat
export type IChatTopicContext = {
  chainKey: string;
  nodeEndpointGroupId: number | null;
  tokenAddress: string;
  campaignId: number | null;
  listProfileId: number[] | null;
  isAllWallet: boolean;
};

export type IChatTopic = {
  id: number;
  agentProfileId: number;
  title: string;
  isTitleEdited: boolean;
  context: IChatTopicContext | null;
  learnedUpTo: number;
  lastMessageAt: number;
  createdAt: number;
  isRunning?: boolean; // the agent is working in this topic now
};

export type IChatTopicList = {
  agentProfileId: number;
  data: IChatTopic[];
  totalData: number;
  page: number;
  openTopicId: number | null;
  // the topic with this openTopicId, null: it does not exist any more
  openTopic: IChatTopic | null;
  // the topic where this agent is working now, only one at a time
  runningTopicId: number | null;
};

export type TurnUsage = {
  inputTokens: number;
  outputTokens: number;
  cacheRead: number;
  cacheCreation: number;
  cacheHitPercent: number;
} | null;

export enum ToolCallStateStatus {
  RUNNING = "running",
  DONE = "done",
  ERROR = "error",
}

export enum WALLET_PROGRESS_STATUS {
  WAITING = "waiting",
  RUNNING = "running",
  DONE = "done",
  FAILED = "failed",
  SKIPPED = "skipped", // example: not enough money
}

export enum TOOL_STOP_STATE {
  STOPPING = "stopping", // no new wallet starts, the current ones finish
  STOPPED = "stopped",
}

export type IWalletProgress = {
  walletAddress: string;
  status: WALLET_PROGRESS_STATUS;
  note?: string; // the result or the error
  txHash?: string;
};

// a tool that works on many wallets
export type IToolProgress = {
  chain?: string;
  startedAt?: number; // when the first wallet started, used for the time left
  stopState?: TOOL_STOP_STATE;
  listWallet: IWalletProgress[];
};

export type ToolCallState = {
  runId: string;
  toolName: string;
  input: Record<string, unknown>;
  result?: string;
  state: ToolCallStateStatus;
  startedAt?: number;
  endedAt?: number;
  // what the agent wrote just before calling this tool (Workflow Agent)
  preamble?: string;
  progress?: IToolProgress;
};

// what the Workflow Agent does in the recording browser
export enum BrowserEventType {
  SESSION_STARTED = "SESSION_STARTED",
  SESSION_ENDED = "SESSION_ENDED",
  OBSERVE = "OBSERVE",
  STEP = "STEP",
}

export type BrowserEvent =
  | { type: BrowserEventType.SESSION_STARTED; url: string }
  | { type: BrowserEventType.SESSION_ENDED }
  | { type: BrowserEventType.OBSERVE; url: string }
  | {
      type: BrowserEventType.STEP;
      intent: string;
      ok: boolean;
      message?: string;
      skipped?: boolean;
    };

export type ITokenInfo = {
  id?: number;
  chainId: string;
  address: string;
  isToken: boolean;
  symbol?: string;
  name?: string;
  decimals?: number;
  tokenProgram?: string; // Solana only: the classic Token Program or Token-2022
  logo?: string;
  lastUsedAt?: number;
  createAt?: number;
  updateAt?: number;
};

export type ITokenBalance = {
  id: string;
  chainKey: string;
  tokenAddress: string; // empty when it can't be chosen in the chat, like ETH
  symbol: string;
  amount: string;
  usdValue: number | null; // null: no price
};

export type IWalletBalance = {
  status: WALLET_BALANCE_STATUS;
  walletCount: number; // all chosen wallets
  shownWalletCount: number; // the first wallets, or all of them
  loadedWalletCount: number;
  isLoading: boolean;
  totalUsdValue: number | null; // null: nothing was read yet
  listToken: ITokenBalance[]; // the tokens with the biggest value
  otherToken: { count: number; usdValue: number | null }; // all tokens that are not in the list
};
