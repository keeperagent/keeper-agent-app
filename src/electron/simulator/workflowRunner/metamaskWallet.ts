import {
  IImportMetamaskNodeConfig,
  IUnlockMetamaskNodeConfig,
  IConnectMetamaskNodeConfig,
  IApproveMetamaskNodeConfig,
  IConfirmMetamaskNodeConfig,
  ICancelMetamaskNodeConfig,
} from "@/electron/type";
import { Metamask } from "@/electron/simulator/category/wallet/metamask";
import { ThreadManager } from "./threadManager";
import { WORKFLOW_TYPE } from "@/electron/constant";
import { WorkflowRunnerArgs, NodeHandler } from "./index";

export class MetamaskWalletWorkflow {
  threadManager: ThreadManager;
  private metamask: Metamask;

  constructor({ threadManager }: WorkflowRunnerArgs) {
    this.threadManager = threadManager;
    this.metamask = new Metamask();
  }

  importMetamaskWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IImportMetamaskNodeConfig>({
      flowProfile,
      taskName: "importMetamaskWallet",

      taskFn: this.metamask.import,
    });

  unlockMetamaskWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IUnlockMetamaskNodeConfig>({
      flowProfile,
      taskName: "unlockMetamaskWallet",

      taskFn: this.metamask.unlock,
    });

  connectMetamaskWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IConnectMetamaskNodeConfig>({
      flowProfile,
      taskName: "connectMetamaskWallet",
      withExtensionPopup: true,
      taskFn: this.metamask.connect,
    });

  approveMetamaskWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IApproveMetamaskNodeConfig>({
      flowProfile,
      taskName: "approveMetamaskWallet",
      withExtensionPopup: true,
      taskFn: this.metamask.approve,
    });

  cancelMetamaskWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ICancelMetamaskNodeConfig>({
      flowProfile,
      taskName: "cancelMetamaskWallet",
      withExtensionPopup: true,
      taskFn: this.metamask.cancel,
    });

  confirmMetamaskWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IConfirmMetamaskNodeConfig>({
      flowProfile,
      taskName: "confirmMetamaskWallet",
      withExtensionPopup: true,
      taskFn: this.metamask.confirm,
    });
}

export const registerMetamaskHandlers = (
  handlers: Map<string, NodeHandler>,
  args: WorkflowRunnerArgs,
) => {
  const s = new MetamaskWalletWorkflow(args);
  handlers.set(WORKFLOW_TYPE.IMPORT_METAMASK_WALLET, s.importMetamaskWallet);
  handlers.set(WORKFLOW_TYPE.UNLOCK_METAMASK_WALLET, s.unlockMetamaskWallet);
  handlers.set(WORKFLOW_TYPE.CONNECT_METAMASK_WALLET, s.connectMetamaskWallet);
  handlers.set(WORKFLOW_TYPE.APPROVE_METAMASK_WALLET, s.approveMetamaskWallet);
  handlers.set(WORKFLOW_TYPE.CANCEL_METAMASK_WALLET, s.cancelMetamaskWallet);
  handlers.set(WORKFLOW_TYPE.CONFIRM_METAMASK_WALLET, s.confirmMetamaskWallet);
};
