import {
  IImportMartianWalletNodeConfig,
  IApproveMetamaskNodeConfig,
  IUnlockMartianWalletNodeConfig,
  ISwitchMartianWalletNodeConfig,
} from "@/electron/type";
import { MartianWallet } from "@/electron/simulator/category/wallet/martian";
import { ThreadManager } from "./threadManager";
import { WORKFLOW_TYPE } from "@/electron/constant";
import { WorkflowRunnerArgs, NodeHandler } from "./index";

export class MartianWalletWorkflow {
  threadManager: ThreadManager;
  private martianWallet: MartianWallet;

  constructor({ threadManager }: WorkflowRunnerArgs) {
    this.threadManager = threadManager;
    this.martianWallet = new MartianWallet();
  }

  importMartianWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IImportMartianWalletNodeConfig>({
      flowProfile,
      taskName: "importMartianWallet",

      taskFn: this.martianWallet.importWallet,
    });

  unlockMartianWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IUnlockMartianWalletNodeConfig>({
      flowProfile,
      taskName: "unlockMartianWallet",

      taskFn: this.martianWallet.unlockWallet,
    });

  approveMartianWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IApproveMetamaskNodeConfig>({
      flowProfile,
      taskName: "approveMartianWallet",
      withExtensionPopup: true,
      taskFn: this.martianWallet.approve,
    });

  switchMartianWallet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ISwitchMartianWalletNodeConfig>({
      flowProfile,
      taskName: "switchMartianWallet",
      withExtensionPopup: true,
      taskFn: this.martianWallet.switch,
    });
}

export const registerMartianHandlers = (
  handlers: Map<string, NodeHandler>,
  args: WorkflowRunnerArgs,
) => {
  const s = new MartianWalletWorkflow(args);
  handlers.set(WORKFLOW_TYPE.IMPORT_MARTIAN_WALLET, s.importMartianWallet);
  handlers.set(WORKFLOW_TYPE.UNLOCK_MARTIAN_WALLET, s.unlockMartianWallet);
  handlers.set(WORKFLOW_TYPE.APPROVE_MARTIAN_WALLET, s.approveMartianWallet);
  handlers.set(WORKFLOW_TYPE.SWITCH_MARTIAN_WALLET, s.switchMartianWallet);
};
