import { telegramBotService } from "@/electron/chatGateway/adapters/telegram";
import { preferenceService } from "@/electron/service/preference";
import { logEveryWhere } from "@/electron/service/util";
import { ISchedule, IJob } from "@/electron/type";
import { SCHEDULE_REPEAT, SCHEDULE_REPEAT_PER_DAY } from "@/electron/constant";

export const toCronExpr = (schedule: ISchedule): string | null => {
  if (schedule.repeatPerDay === SCHEDULE_REPEAT_PER_DAY.MANY_TIME_PER_DAY) {
    return null;
  }

  const startTime = new Date(schedule.startTime || 0);
  const minute = startTime.getMinutes();
  const hour = startTime.getHours();

  if (schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT) {
    const dayOfMonth = startTime.getDate();
    const month = startTime.getMonth() + 1;
    return `${minute} ${hour} ${dayOfMonth} ${month} *`;
  }

  return `${minute} ${hour} * * *`;
};

export const shouldRunToday = (repeat: string | undefined): boolean => {
  if (repeat === SCHEDULE_REPEAT.EVERY_DAY) {
    return true;
  }

  const isEvenDay = new Date().getDate() % 2 === 0;
  const expectedRepeat = isEvenDay
    ? SCHEDULE_REPEAT.EVEN_DAY
    : SCHEDULE_REPEAT.ODD_DAY;
  return repeat === expectedRepeat;
};

export const notifyScheduleFailure = async (
  schedule: ISchedule,
  job: IJob,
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
      `<b>Schedule Job Failed</b>\n` +
      `<b>Schedule:</b> ${schedule.name}\n` +
      `<b>Error:</b> ${errorMessage || "Unknown error"}`;
    await telegramBotService.sendMessage(botToken, msg, chatId);
  } catch (err: any) {
    logEveryWhere({
      message: `notifyScheduleFailure() error: ${err?.message}`,
    });
  }
};
