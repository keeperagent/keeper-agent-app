import cron from "node-cron";
import dayjs from "dayjs";
import { preferenceService } from "@/electron/service/preference";
import { applyAppLimits } from "@/electron/service/limit/appLimits";
import { loadRpcLimits } from "@/electron/service/limit/rpcLimitLoader";
import { pipelineExecutionDB } from "@/electron/database/pipelineExecution";
import { agentTaskExecutionDB } from "@/electron/database/agentTaskExecution";
import type { IPreference } from "@/electron/type";

const PREFERENCE_REFRESH_CRON = "*/1 * * * *";
const DELETE_OLD_LOG_CRON = "0 * * * *";

let currentPreference: IPreference | null = null;
export const getPreference = (): IPreference | null => currentPreference;

const deleteOldHistory = async (): Promise<void> => {
  const age = currentPreference?.maxLogAge;
  if (!age || age <= 0) {
    return;
  }
  const minDay = dayjs(new Date().getTime()).subtract(age, "day").toDate();
  await pipelineExecutionDB.deleteOlderThan(minDay.getTime());
  await agentTaskExecutionDB.deleteOlderThan(minDay.getTime());
};

export const startScheduleMaintenance = async (): Promise<void> => {
  const [preference] = await preferenceService.getOnePreference();
  currentPreference = preference;
  applyAppLimits(preference);
  await loadRpcLimits();

  cron.schedule(PREFERENCE_REFRESH_CRON, async () => {
    const [preference] = await preferenceService.getOnePreference();
    currentPreference = preference;
  });

  await deleteOldHistory();
  cron.schedule(DELETE_OLD_LOG_CRON, deleteOldHistory);
};
