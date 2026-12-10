import cron from "node-cron";
import dayjs from "dayjs";
import { preferenceService } from "@/electron/service/preference";
import { scheduleDB } from "@/electron/database/schedule";
import { appLogDB } from "@/electron/database/appLog";
import { AppLogType, type IPreference } from "@/electron/type";

const PREFERENCE_REFRESH_CRON = "*/1 * * * *";
const RESET_JOBS_EACH_DAY_CRON = "*/15 * * * *";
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

  cron.schedule(RESET_JOBS_EACH_DAY_CRON, async () => {
    if (!currentPreference) {
      return;
    }

    const { dayResetJobStatus = 0 } = currentPreference;
    const currentDay = new Date();
    if (
      dayResetJobStatus > 0 &&
      dayjs(currentDay).diff(dayjs(dayResetJobStatus), "day") === 0
    ) {
      return;
    }

    await scheduleDB.resetScheduleEachDay();
    // mark job as reset for the current day
    await preferenceService.updatePreference({
      id: currentPreference?.id,
      dayResetJobStatus: currentDay.getTime(),
    });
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
