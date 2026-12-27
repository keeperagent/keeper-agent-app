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
import { RunResultWrapper } from "./style";

type IProps = {
  run?: IRunSummary;
  listRunning: IRunningWorkflow[]; // live runs of this campaign, workflow or pipeline
  isDetail?: boolean; // the expanded row has room for "passed" and how long it took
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

const TEXT_KEY: Record<string, string> = {
  [AgentScheduleStatus.SUCCESS]: "campaign.succeeded",
  [AgentScheduleStatus.ERROR]: "campaign.failed",
  [AgentScheduleStatus.INTERRUPTED]: "campaign.stopped",
  [AgentScheduleStatus.SKIPPED]: "campaign.skipped",
};

// result of one run, e.g. "294/300 · 2 hours ago"
const RunResult = (props: IProps) => {
  const { run, listRunning, isDetail } = props;
  const { translate } = useTranslation();
  const status = getRunStatus(run, listRunning);
  const badge = <Badge status={BADGE_STATUS[status]} />;

  if (status === CAMPAIGN_STATUS.WAITING) {
    return (
      <RunResultWrapper>
        {badge} {translate("campaign.waiting")}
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
        {badge} {translate("running")}
        <span className="time">
          {" · "}
          <Duration duration={Date.now() - runningSince} />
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
  let text = translate(TEXT_KEY[run.status || ""]);
  if (total > 0 && status !== CAMPAIGN_STATUS.STOPPED) {
    text = `${run.profileSuccess || 0}/${total}`;
    if (isDetail) {
      text = `${text} ${translate("campaign.passed")}`;
    }
  }

  const { startedAt = 0, finishedAt = 0 } = run;
  const listTime = [startedAt, finishedAt].filter(Boolean);

  return (
    <RunResultWrapper title={listTime.map(formatTimeToDate).join(" → ")}>
      {badge} {text}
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
