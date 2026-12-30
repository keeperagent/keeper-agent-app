import { IFlowProfile, ISendTelegramNodeConfig } from "@/electron/type";
import { Telegram } from "@/electron/simulator/category/social/telegram";
import { ThreadManager } from "./threadManager";
import { WORKFLOW_TYPE } from "@/electron/constant";
import { WorkflowRunnerArgs, NodeHandler } from "./index";

export class TelegramWorkflow {
  threadManager: ThreadManager;
  private telegram: Telegram;

  constructor({ threadManager }: WorkflowRunnerArgs) {
    this.threadManager = threadManager;
    this.telegram = new Telegram();
  }

  sendTelegram = async (
    flowProfile: IFlowProfile,
  ): Promise<[IFlowProfile | null, Error | null]> => {
    return this.threadManager.runNormalTask<ISendTelegramNodeConfig>({
      flowProfile,
      taskFn: this.telegram.sendMessage,
      timeout:
        ((flowProfile?.config as ISendTelegramNodeConfig)?.timeout || 0) * 1000,
      taskName: "sendTelegram",
      withoutBrowser: true,
    });
  };
}

export const registerTelegramHandlers = (
  handlers: Map<string, NodeHandler>,
  args: WorkflowRunnerArgs,
) => {
  const s = new TelegramWorkflow(args);
  handlers.set(WORKFLOW_TYPE.SEND_TELEGRAM, s.sendTelegram);
};
