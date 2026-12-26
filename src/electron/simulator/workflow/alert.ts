import dayjs from "dayjs";
import { MESSAGE } from "@/electron/constant";
import { ICampaign, IFlowProfile, IWorkflow } from "@/electron/type";
import { preferenceService } from "@/electron/service/preference";
import { telegramBotService } from "@/electron/chatGateway/adapters/telegram";
import { mainWindow } from "@/electron/main";

const sendMessageTelegram = async (message: string): Promise<Error | null> => {
  const [preference] = await preferenceService.getOnePreference();
  const err = await telegramBotService.sendMessage(
    preference?.botTokenTelegram || "",
    message,
    preference?.chatIdTelegram?.toString() || "",
  );
  return err;
};

// only when the node has "alert Telegram when error" on
export const alertNodeError = (
  { profile, config }: IFlowProfile,
  error: Error,
  workflow: IWorkflow | null,
  campaign: ICampaign | null,
) => {
  if (!config?.alertTelegramWhenError) {
    return;
  }

  let errorMessage = "";
  errorMessage += `<i>${error}</i>\n`;
  errorMessage += `<strong>Current time:</strong> ${dayjs().format(
    "YYYY-MM-DD HH:mm",
  )}\n`;
  if (campaign) {
    errorMessage += `<strong>Campaign name:</strong> ${campaign?.name}\n`;
  }

  errorMessage += `<strong>Workflow name:</strong> ${workflow?.name}\n`;
  errorMessage += `<strong>Processor name:</strong> ${config?.name}\n`;

  if (profile?.name) {
    errorMessage += `<strong>Profile name:</strong> ${profile?.name}`;
  }

  sendMessageTelegram(errorMessage);
};

// tells the UI, and Telegram when it monitors this campaign
export const notifyRunCompleted = (
  runId: string,
  campaignId: number,
  workflow: IWorkflow | null,
  campaign: ICampaign | null,
) => {
  mainWindow?.webContents.send(MESSAGE.SCRIPT_RUN_COMPLETED, {
    runId,
    isRunWithCampaign: Boolean(campaignId),
  });

  if (campaignId && telegramBotService.isMonitoring(campaignId)) {
    telegramBotService.reportWorkflowCompleted(
      campaignId,
      workflow?.name || "Unknown",
      campaign?.name || "Unknown",
    );
  }
};
