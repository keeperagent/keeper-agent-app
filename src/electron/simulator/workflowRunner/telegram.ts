import { ISendTelegramNodeConfig } from "@/electron/type";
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

  sendTelegram: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ISendTelegramNodeConfig>({
      flowProfile,
      taskName: "sendTelegram",
      withoutBrowser: true,
      taskFn: this.telegram.sendMessage,
    });
}

export const registerTelegramHandlers = (
  handlers: Map<string, NodeHandler>,
  args: WorkflowRunnerArgs,
) => {
  const s = new TelegramWorkflow(args);
  handlers.set(WORKFLOW_TYPE.SEND_TELEGRAM, s.sendTelegram);
};
