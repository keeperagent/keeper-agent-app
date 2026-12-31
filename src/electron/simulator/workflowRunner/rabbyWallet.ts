import {
  IUnlockRabbyWalletNodeConfig,
  IRabbyAddNetworkNodeConfig,
  IImportRabbyWalletNodeConfig,
  IConnectRabbyWalletNodeConfig,
  ISignRabbyWalletNodeConfig,
  ICancelRabbyWalletNodeConfig,
} from "@/electron/type";
import { RabbyWallet } from "@/electron/simulator/category/wallet/rabby";
import { WORKFLOW_TYPE } from "@/electron/constant";
import { WorkflowRunnerArgs, NodeHandler } from "./index";
import { ThreadManager } from "./threadManager";

export class RabbyWalletWorkflow {
  threadManager: ThreadManager;
  private rabbyWallet: RabbyWallet;

  constructor({ threadManager }: WorkflowRunnerArgs) {
    this.threadManager = threadManager;
    this.rabbyWallet = new RabbyWallet();
  }

  importRabbyWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IImportRabbyWalletNodeConfig>({
      flowProfile,
      taskName: "importRabbyWallet",

      taskFn: this.rabbyWallet.imporWallet,
    });

  connectRabbyWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IConnectRabbyWalletNodeConfig>({
      flowProfile,
      taskName: "connectRabbyWallet",
      withExtensionPopup: true,
      taskFn: this.rabbyWallet.connectWallet,
    });

  signRabbyWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ISignRabbyWalletNodeConfig>({
      flowProfile,
      taskName: "signRabbyWallet",
      withExtensionPopup: true,
      taskFn: this.rabbyWallet.sign,
    });

  cancelRabbyWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ICancelRabbyWalletNodeConfig>({
      flowProfile,
      taskName: "cancelRabbyWallet",
      withExtensionPopup: true,
      taskFn: this.rabbyWallet.cancel,
    });

  unlockRabbyWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IUnlockRabbyWalletNodeConfig>({
      flowProfile,
      taskName: "unlockRabbyWallet",

      taskFn: this.rabbyWallet.unlockWallet,
    });

  addNetworkRabby: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IRabbyAddNetworkNodeConfig>({
      flowProfile,
      taskName: "addNetworkRabby",

      taskFn: this.rabbyWallet.addNetwork,
    });
}

export const registerRabbyHandlers = (
  handlers: Map<string, NodeHandler>,
  args: WorkflowRunnerArgs,
) => {
  const s = new RabbyWalletWorkflow(args);
  handlers.set(WORKFLOW_TYPE.IMPORT_RABBY_WALLET, s.importRabbyWallet);
  handlers.set(WORKFLOW_TYPE.CONNECT_RABBY_WALLET, s.connectRabbyWallet);
  handlers.set(WORKFLOW_TYPE.UNLOCK_RABBY_WALLET, s.unlockRabbyWallet);
  handlers.set(WORKFLOW_TYPE.CANCEL_RABBY_WALLET, s.cancelRabbyWallet);
  handlers.set(WORKFLOW_TYPE.SIGN_RABBY_WALLET, s.signRabbyWallet);
  handlers.set(WORKFLOW_TYPE.ADD_NETWORK_RABBY_WALLET, s.addNetworkRabby);
};
