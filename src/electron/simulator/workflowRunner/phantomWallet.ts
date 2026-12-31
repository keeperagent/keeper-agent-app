import {
  IImportPhantomWalletNodeConfig,
  IUnlockPhantomWalletNodeConfig,
  IConnectPhantomWalletNodeConfig,
  IClickConfirmPhantomWalletNodeConfig,
} from "@/electron/type";
import { PhantomWallet } from "@/electron/simulator/category/wallet/phantom";
import { ThreadManager } from "./threadManager";
import { WORKFLOW_TYPE } from "@/electron/constant";
import { WorkflowRunnerArgs, NodeHandler } from "./index";

export class PhantomWalletWorkflow {
  threadManager: ThreadManager;
  private phantomWallet: PhantomWallet;

  constructor({ threadManager }: WorkflowRunnerArgs) {
    this.threadManager = threadManager;
    this.phantomWallet = new PhantomWallet();
  }

  importPhantomWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IImportPhantomWalletNodeConfig>({
      flowProfile,
      taskName: "importPhantomWallet",

      taskFn: this.phantomWallet.importWallet,
    });

  unlockPhantomWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IUnlockPhantomWalletNodeConfig>({
      flowProfile,
      taskName: "unlockPhantomWallet",

      taskFn: this.phantomWallet.unlockWallet,
    });

  connectPhantomWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IConnectPhantomWalletNodeConfig>({
      flowProfile,
      taskName: "connectPhantomWallet",
      withExtensionPopup: true,
      taskFn: this.phantomWallet.connectWallet,
    });

  clickConfirmPhantomWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IClickConfirmPhantomWalletNodeConfig>({
      flowProfile,
      taskName: "clickConfirmPhantomWallet",
      withExtensionPopup: true,
      taskFn: this.phantomWallet.clickConfirm,
    });
}

export const registerPhantomHandlers = (
  handlers: Map<string, NodeHandler>,
  args: WorkflowRunnerArgs,
) => {
  const s = new PhantomWalletWorkflow(args);
  handlers.set(WORKFLOW_TYPE.IMPORT_PHANTOM_WALLET, s.importPhantomWallet);
  handlers.set(WORKFLOW_TYPE.UNLOCK_PHANTOM_WALLET, s.unlockPhantomWallet);
  handlers.set(WORKFLOW_TYPE.CONNECT_PHANTOM_WALLET, s.connectPhantomWallet);
  handlers.set(
    WORKFLOW_TYPE.CLICK_CONFIRM_PHANTOM_WALLET,
    s.clickConfirmPhantomWallet,
  );
};
