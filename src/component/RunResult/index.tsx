import dayjs from "dayjs";
import _ from "lodash";
import { Badge } from "antd";
import Duration from "@/component/StatCards/Duration";
import { EMPTY_STRING } from "@/config/constant";
import { CAMPAIGN_STATUS } from "@/electron/constant";
import { getRunStatus } from "@/electron/runStatus";
import {
  AgentScheduleStatus,
  IRunSummary,
  IRunningWorkflow,
} from "@/electron/type";
import { useTranslation } from "@/hook";
import { formatTimeToDate } from "@/service/util";
import RunningTime from "./RunningTime";
import { RunResultWrapper } from "./style";

type IProps = {
  run?: IRunSummary;
  listRunning: IRunningWorkflow[]; // live runs of this campaign, workflow or pipeline
  isDetail?: boolean; // the expanded row has room for "passed" and how long it took
  isTitleHidden?: boolean; // the caller shows its own hover info
};

const BADGE_STATUS: Record<
  CAMPAIGN_STATUS,
  "processing" | "success" | "warning" | "error" | "default"
> = {
  [CAMPAIGN_STATUS.RUNNING]: "processing",
  [CAMPAIGN_STATUS.WAITING]: "default",
  [CAMPAIGN_STATUS.PASSED]: "success",
  [CAMPAIGN_STATUS.SOME_FAILED]: "warning",
  [CAMPAIGN_STATUS.FAILED]: "error",
  [CAMPAIGN_STATUS.STOPPED]: "default",
  [CAMPAIGN_STATUS.NO_RUN]: "default",
};

export const RUN_TEXT_KEY: Record<string, string> = {
  [AgentScheduleStatus.RUNNING]: "running",
  [AgentScheduleStatus.SUCCESS]: "campaign.succeeded",
  [AgentScheduleStatus.ERROR]: "campaign.failed",
  [AgentScheduleStatus.INTERRUPTED]: "campaign.stopped",
  [AgentScheduleStatus.SKIPPED]: "campaign.skipped",
};

// result of one run, e.g. "294/300 · 2 hours ago"
const RunResult = (props: IProps) => {
  const { run, listRunning, isDetail, isTitleHidden } = props;
  const { translate } = useTranslation();
  const status = getRunStatus(run, listRunning);
  const badge = <Badge status={BADGE_STATUS[status]} />;

  if (status === CAMPAIGN_STATUS.WAITING) {
    return (
      <RunResultWrapper>
        {badge}
        {translate("campaign.waiting")}
      </RunResultWrapper>
    );
  }

  if (status === CAMPAIGN_STATUS.RUNNING) {
    const longestRun = _.minBy(
      listRunning.filter((running) => !running.isWaiting),
      "startedAt",
    );
    const runningSince = longestRun?.startedAt || run?.startedAt || Date.now();
    return (
      <RunResultWrapper>
        {badge}
        {translate("running")}
        <span className="time">
          {" · "}
          <RunningTime startedAt={runningSince} />
        </span>
      </RunResultWrapper>
    );
  }

  if (!run || status === CAMPAIGN_STATUS.NO_RUN) {
    return (
      <RunResultWrapper className="empty">{EMPTY_STRING}</RunResultWrapper>
    );
  }

  const total = run.profileTotal || 0;
  let text = translate(RUN_TEXT_KEY[run.status || ""]);
  if (total > 0 && status !== CAMPAIGN_STATUS.STOPPED) {
    text = `${run.profileSuccess || 0}/${total}`;
    if (isDetail) {
      text = `${text} ${translate("campaign.passed")}`;
    }
  }

  const { startedAt = 0, finishedAt = 0 } = run;
  const listTime = [startedAt, finishedAt].filter(Boolean);
  const title = isTitleHidden
    ? undefined
    : listTime.map(formatTimeToDate).join(" → ");

  return (
    <RunResultWrapper title={title}>
      {badge}
      {text}
      <span className="time">
        {" · "}
        {dayjs(finishedAt || startedAt).fromNow()}
        {isDetail && finishedAt > startedAt && (
          <span>
            {" · "}
            {translate("campaign.took")}{" "}
            <Duration duration={finishedAt - startedAt} />
          </span>
        )}
      </span>
    </RunResultWrapper>
  );
};

export default RunResult;
