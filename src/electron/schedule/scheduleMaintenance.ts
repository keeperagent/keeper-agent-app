import cron from "node-cron";
import dayjs from "dayjs";
import { preferenceService } from "@/electron/service/preference";
import { appLogDB } from "@/electron/database/appLog";
import { AppLogType, type IPreference } from "@/electron/type";

const PREFERENCE_REFRESH_CRON = "*/1 * * * *";
const DELETE_OLD_LOG_CRON = "0 * * * *";

let currentPreference: IPreference | null = null;
export const getPreference = (): IPreference | null => currentPreference;

export const startScheduleMaintenance = async (): Promise<void> => {
  const [preference] = await preferenceService.getOnePreference();
  currentPreference = preference;

  cron.schedule(PREFERENCE_REFRESH_CRON, async () => {
    const [preference] = await preferenceService.getOnePreference();
    currentPreference = preference;
  });

  cron.schedule(DELETE_OLD_LOG_CRON, async () => {
    if (!currentPreference) {
      return;
    }
    const currentDate = new Date().getTime();
    const logTypes = [
      { age: currentPreference.maxLogAge, type: AppLogType.SCHEDULE },
    ];
    for (const { age, type } of logTypes) {
      if (!age || age <= 0) {
        continue;
      }
      const minDay = dayjs(currentDate).subtract(age, "day").toDate();
      await appLogDB.deleteAppLogCron(minDay.getTime(), type);
    }
  });
};
