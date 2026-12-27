import { CAMPAIGN_STATUS } from "@/electron/constant";
import {
  AgentScheduleStatus,
  IRunSummary,
  IRunningWorkflow,
} from "@/electron/type";

// Status of a campaign, workflow or pipeline, e.g. 294/300 passed -> SOME_FAILED.
export const getRunStatus = (
  run: IRunSummary | undefined,
  listRunning: IRunningWorkflow[],
): CAMPAIGN_STATUS => {
  if (listRunning.some((running) => !running.isWaiting)) {
    return CAMPAIGN_STATUS.RUNNING;
  }
  if (listRunning.length > 0) {
    return CAMPAIGN_STATUS.WAITING;
  }

  const total = run?.profileTotal || 0;
  const success = run?.profileSuccess || 0;
  switch (run?.status) {
    // a pipeline can run without a live workflow, e.g. during an agent step
    case AgentScheduleStatus.RUNNING:
      return CAMPAIGN_STATUS.RUNNING;
    case AgentScheduleStatus.INTERRUPTED:
    case AgentScheduleStatus.SKIPPED:
      return CAMPAIGN_STATUS.STOPPED;
    case AgentScheduleStatus.SUCCESS:
    case AgentScheduleStatus.ERROR:
      if (success > 0 && success < total) {
        return CAMPAIGN_STATUS.SOME_FAILED;
      }
      if (
        run.status === AgentScheduleStatus.ERROR ||
        (total > 0 && success === 0)
      ) {
        return CAMPAIGN_STATUS.FAILED;
      }
      return CAMPAIGN_STATUS.PASSED;
    default:
      return CAMPAIGN_STATUS.NO_RUN;
  }
};
