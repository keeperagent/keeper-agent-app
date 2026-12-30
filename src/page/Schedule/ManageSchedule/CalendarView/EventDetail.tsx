import dayjs from "dayjs";
import { RUN_TEXT_KEY } from "@/component/RunResult";
import { AgentScheduleStatus } from "@/electron/type";
import { useTranslation } from "@/hook";
import { formatDurationBetween, formatTimeToDate } from "@/service/util";
import { DetailWrapper } from "./style";
import { getCronText, getOutcomeText, ICalendarItem } from "./util";

type IProps = { item: ICalendarItem };

const STATUS_CLASS: Record<string, string> = {
  [AgentScheduleStatus.RUNNING]: "success",
  [AgentScheduleStatus.SUCCESS]: "success",
  [AgentScheduleStatus.ERROR]: "error",
};

// all details of a tile, in the click menu
const EventDetail = (props: IProps) => {
  const { schedule, isPaused, outcome } = props.item;
  const { translate } = useTranslation();
  const run = outcome?.run;
  const isDay = Boolean(outcome && !run);

  const renderRow = (label: string, value: string, className = "") => (
    <div className="row">
      <span className="label">{translate(label)}:</span>
      <span className={`value ${className}`}>{value}</span>
    </div>
  );

  let nextRunText = "";
  if (isPaused) {
    nextRunText = translate("paused");
  } else if (schedule.nextRunAt) {
    nextRunText = dayjs(schedule.nextRunAt).fromNow();
  }
  const cronText = getCronText(schedule.cronExpr);
  const lastStatus = schedule.lastRun?.status;
  const isFinished = Boolean(run?.finishedAt && run.finishedAt > run.startedAt);

  return (
    <DetailWrapper>
      <div className="name">{schedule.name}</div>
      {schedule.note && <div className="note">{schedule.note}</div>}

      {outcome &&
        renderRow(
          isDay ? "schedule.thisDay" : "schedule.thisRun",
          getOutcomeText(outcome, translate),
          STATUS_CLASS[outcome.status || ""],
        )}
      {run && renderRow("pipeline.runStarted", formatTimeToDate(run.startedAt))}
      {run &&
        isFinished &&
        renderRow(
          "pipeline.runTook",
          formatDurationBetween(run.startedAt, run.finishedAt!),
        )}
      {run?.errorMessage && <div className="message">{run.errorMessage}</div>}

      {cronText && renderRow("schedule.scheduleColumn", cronText)}
      {nextRunText && renderRow("schedule.nextRun", nextRunText)}
      {lastStatus &&
        renderRow(
          "schedule.lastStatus",
          translate(RUN_TEXT_KEY[lastStatus]),
          STATUS_CLASS[lastStatus],
        )}
    </DetailWrapper>
  );
};

export default EventDetail;
