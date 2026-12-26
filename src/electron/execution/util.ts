import { telegramBotService } from "@/electron/chatGateway/adapters/telegram";
import { preferenceService } from "@/electron/service/preference";
import { logEveryWhere } from "@/electron/service/util";
import { IPipelineStep } from "@/electron/type";

export const notifyStepFailure = async (
  containerName: string,
  job: IPipelineStep,
  errorMessage: string,
): Promise<void> => {
  try {
    if (!job.notifyPlatform) {
      return;
    }
    const [preference] = await preferenceService.getOnePreference();
    const chatId = preference?.chatIdTelegram?.toString() || "";
    const botToken = preference?.botTokenTelegram || "";
    if (!chatId || !botToken) {
      return;
    }
    const msg =
      `<b>Step Failed</b>\n` +
      `<b>${containerName}</b>\n` +
      `<b>Error:</b> ${errorMessage || "Unknown error"}`;
    await telegramBotService.sendMessage(botToken, msg, chatId);
  } catch (err: any) {
    logEveryWhere({
      message: `notifyStepFailure() error: ${err?.message}`,
    });
  }
};
