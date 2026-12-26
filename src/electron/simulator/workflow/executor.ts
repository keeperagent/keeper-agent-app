import { IFlowProfile } from "@/electron/type";
import { WORKFLOW_TYPE } from "@/electron/constant";
import {
  WorkflowRunnerArgs,
  NodeHandler,
} from "@/electron/simulator/workflowRunner";
import { ThreadManager } from "@/electron/simulator/workflowRunner/threadManager";
import { registerBrowserHandlers } from "@/electron/simulator/workflowRunner/browserInteraction";
import { registerOnChainHandlers } from "@/electron/simulator/workflowRunner/onchain";
import { registerMetamaskHandlers } from "@/electron/simulator/workflowRunner/metamaskWallet";
import { registerMartianHandlers } from "@/electron/simulator/workflowRunner/martianWallet";
import { registerPhantomHandlers } from "@/electron/simulator/workflowRunner/phantomWallet";
import { registerRabbyHandlers } from "@/electron/simulator/workflowRunner/rabbyWallet";
import { registerTelegramHandlers } from "@/electron/simulator/workflowRunner/telegram";
import { registerTwitterHandlers } from "@/electron/simulator/workflowRunner/twitter";
import { registerOtherHandlers } from "@/electron/simulator/workflowRunner/others";
import { registerAgentHandlers } from "@/electron/simulator/workflowRunner/agent";
import { registerLaunchTokenHandlers } from "@/electron/simulator/workflowRunner/launchToken";
import { registerSwapHandlers } from "@/electron/simulator/workflowRunner/swap";
import { MESSAGE_LOOP_DONE } from "@/electron/simulator/constant";
import { ILoopNodeConfig } from "@/electron/type";
import { EVMContractSnipperManager } from "@/electron/simulator/category/onchain/evmContractSniper";
import { TelegramSniperManager } from "@/electron/simulator/category/social/telegramSniper";
import { PriceCheckingManager } from "@/electron/simulator/category/pricing/priceChecking";
import { MarketcapCheckingManager } from "@/electron/simulator/category/pricing/marketcapChecking";
import { licenseService } from "@/electron/service/licenseService";

export class Executor {
  private handlers = new Map<string, NodeHandler>();
  threadManager: ThreadManager;
  contractSniperManager: EVMContractSnipperManager;
  telegramSniperManager: TelegramSniperManager;
  priceCheckingManager: PriceCheckingManager;
  marketcapCheckingManager: MarketcapCheckingManager;

  constructor(args: WorkflowRunnerArgs) {
    this.threadManager = args.threadManager;
    this.contractSniperManager = args.evmContractSnipperManager;
    this.telegramSniperManager = args.telegramSniperManager;
    this.priceCheckingManager = args.priceCheckingManager;
    this.marketcapCheckingManager = args.marketcapCheckingManager;

    registerBrowserHandlers(this.handlers, args);
    registerOnChainHandlers(this.handlers, args);
    registerMetamaskHandlers(this.handlers, args);
    registerMartianHandlers(this.handlers, args);
    registerPhantomHandlers(this.handlers, args);
    registerRabbyHandlers(this.handlers, args);
    registerTelegramHandlers(this.handlers, args);
    registerTwitterHandlers(this.handlers, args);
    registerOtherHandlers(this.handlers, args);
    registerAgentHandlers(this.handlers, args);
    registerLaunchTokenHandlers(this.handlers, args);
    registerSwapHandlers(this.handlers, args);

    this.handlers.set(
      WORKFLOW_TYPE.SWITCH_WINDOW,
      args.threadManager.getExtensionPage,
    );
  }

  private runHandler = async (
    flowProfile: IFlowProfile,
    handler: (
      flowProfile: IFlowProfile,
    ) => Promise<[IFlowProfile | null, Error | null, ...any]>,
  ): Promise<[IFlowProfile | null, Error | null]> => {
    const [updatedFlowProfile, err] = await handler(flowProfile);

    return [
      {
        ...updatedFlowProfile,
        threadID: updatedFlowProfile?.threadID!,
        endTimestamp: new Date().getTime(),
      },
      err,
    ];
  };

  runNode = async (
    workflowType: string,
    flowProfile: IFlowProfile,
  ): Promise<[IFlowProfile | null, Error | null]> => {
    const nodeQuotaLimit = licenseService.isFreeTier;
    if (nodeQuotaLimit) {
      return [flowProfile, new Error("Node execution limit exceeded")];
    }

    if (workflowType === WORKFLOW_TYPE.LOOP) {
      const nodeId = flowProfile?.nodeID || "";
      const numberOfLoop = (flowProfile?.config as ILoopNodeConfig)?.loop || 0;
      const currentCount = (flowProfile?.loopCounters?.[nodeId] || 0) + 1;

      if (currentCount < numberOfLoop) {
        return [
          {
            ...flowProfile,
            loopCounters: {
              ...flowProfile?.loopCounters,
              [nodeId]: currentCount,
            },
          },
          null,
        ];
      }

      return [
        {
          ...flowProfile,
          loopCounters: { ...flowProfile?.loopCounters, [nodeId]: 0 },
        },
        new Error(MESSAGE_LOOP_DONE),
      ];
    }

    // it only creates the profiles, which was done before the run started
    if (workflowType === WORKFLOW_TYPE.GENERATE_PROFILE) {
      return [flowProfile, null];
    }

    const handler = this.handlers.get(workflowType);
    if (!handler) {
      return [flowProfile, new Error(`No handler for ${workflowType}`)];
    }

    return this.runHandler(flowProfile, handler);
  };
}
