import _ from "lodash";
import dayjs from "dayjs";
import { MESSAGE } from "@/electron/constant";
import { agentTaskDB } from "@/electron/database/agentTask";
import { pipelineExecutionDB } from "@/electron/database/pipelineExecution";
import { scheduleDB } from "@/electron/database/schedule";
import { walletDB } from "@/electron/database/wallet";
import { walletActivityDB } from "@/electron/database/walletActivity";
import { preferenceService } from "@/electron/service/preference";
import { runManager } from "@/electron/simulator/workflow/runManager";
import type { IDashboardStats, IRunningItem } from "@/electron/type";
import { getListRunningPipeline } from "./pipeline";
import { onIpc } from "./helpers";

// today and the 6 days before, the same as the runs
const FAILED_TASK_DAYS_AGO = 6;

const getListRunningItem = async (): Promise<IRunningItem[]> => {
  const listPipeline = await getListRunningPipeline();
  const listPipelineItem: IRunningItem[] = listPipeline.map((pipeline) => ({
    key: `pipeline-${pipeline.pipelineExecutionId}`,
    name: pipeline.pipelineName,
    startedAt: pipeline.startedAt,
    isWaiting: pipeline.isWaiting,
    pipelineExecutionId: pipeline.pipelineExecutionId,
  }));
  // a workflow inside a pipeline is already shown by its pipeline
  const listWorkflowItem: IRunningItem[] = runManager
    .list()
    .filter((running) => !running.pipelineId)
    .map((running) => ({
      key: `workflow-${running.runId}`,
      name: running.workflowName || `#${running.workflowId}`,
      startedAt: running.startedAt,
      isWaiting: Boolean(running.isWaiting),
      workflowId: running.workflowId,
    }));
  return _.sortBy([...listPipelineItem, ...listWorkflowItem], "startedAt");
};

export const runStatisticController = () => {
  onIpc(
    MESSAGE.GET_DASHBOARD_STATS,
    MESSAGE.GET_DASHBOARD_STATS_RES,
    async (event, _payload) => {
      const [preference] = await preferenceService.getOnePreference();
      const [runStats, runError] =
        await pipelineExecutionDB.getDashboardRunStats();
      const [nextSchedule, nextError] = await scheduleDB.getNextSchedule();
      const pausedCount = await scheduleDB.countPausedSchedule();
      const [walletActivity, walletError] =
        await walletActivityDB.getWalletActivityStats();
      const [walletCount, countError] = await walletDB.getWalletCount();
      const [listFailedTask, taskError] = await agentTaskDB.getListFailedTask(
        dayjs().startOf("day").subtract(FAILED_TASK_DAYS_AGO, "day").valueOf(),
      );
      const error =
        runError || nextError || walletError || countError || taskError;
      if (!runStats || !walletActivity || !walletCount || error) {
        event.reply(MESSAGE.GET_DASHBOARD_STATS_RES, {
          error: error?.message || "Can not get dashboard stats",
        });
        return;
      }

      const listRunning = await getListRunningItem();
      const listFailure = _.orderBy(
        [...runStats.listFailed, ...listFailedTask],
        ["time"],
        ["desc"],
      );
      const data: IDashboardStats = {
        listDay: runStats.listDay,
        pipelineRunCount: runStats.pipelineRunCount,
        listRunning,
        nextSchedule,
        pausedCount,
        isScheduleStopped: Boolean(preference?.isStopAllSchedule),
        walletActivity,
        walletCount,
        listFailure,
      };
      event.reply(MESSAGE.GET_DASHBOARD_STATS_RES, { data });
    },
  );
};
