import { Page } from "playwright-core";
import {
  ISendTelegramNodeConfig,
  IWorkflowVariable,
  IFlowProfile,
} from "@/electron/type";
import { getActualValue, processSkipSetting } from "@/electron/simulator/util";
import { telegramBotService } from "@/electron/chatGateway/adapters/telegram";

export class Telegram {
  sendMessage = async (
    page: Page,
    config: ISendTelegramNodeConfig,
    listVariable: IWorkflowVariable[],
    flowProfile: IFlowProfile,
  ): Promise<IFlowProfile | null> => {
    if (processSkipSetting(config, listVariable)) {
      return flowProfile;
    }

    const err = await telegramBotService.sendMessage(
      config?.botToken || "",
      getActualValue(config?.message || "", listVariable),
      config?.chatId || "",
      config?.imageGIF,
    );
    if (err) {
      throw err;
    }

    return flowProfile;
  };
}
