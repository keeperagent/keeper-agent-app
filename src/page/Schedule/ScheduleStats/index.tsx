import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatedNumber } from "@/component";
import Duration from "@/component/StatCards/Duration";
import RunBars, { countRun } from "@/component/StatCards/RunBars";
import TopFailing from "@/component/StatCards/TopFailing";
import { Wrapper } from "@/component/StatCards/style";
import {
  useGetScheduleStats,
  useOnExecutionUpdated,
  useTranslation,
} from "@/hook";

const REFRESH_TIME_MS = 30_000;

const ScheduleStats = () => {
  const { translate } = useTranslation();
  const navigate = useNavigate();
  const { data, getScheduleStats } = useGetScheduleStats();
  const [now, setNow] = useState(Date.now());

  const refresh = useCallback(() => {
    setNow(Date.now());
    getScheduleStats();
  }, []);
  useOnExecutionUpdated(refresh);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_TIME_MS);
    return () => clearInterval(timer);
  }, []);

  const listDay = data?.listDay || [];
  const failingSchedule = data?.failingSchedule;
  const pausedCount = data?.pausedCount || 0;
  const listActive = (data?.listRunning || []).filter(
    (running) => !running.isWaiting,
  );
  const listWaiting = (data?.listRunning || []).filter(
    (running) => running.isWaiting,
  );
  const longestRun = listActive[0]; // the backend sorts them by start time
  const nextSchedule = data?.isScheduleStopped ? null : data?.nextSchedule;

  const onViewHistory = (scheduleId: number) => {
    navigate(`/dashboard/pipeline?mode=HISTORY&scheduleId=${scheduleId}`);
  };

  const onOpenSchedule = (scheduleId: number) => {
    navigate(`/dashboard/schedule?scheduleId=${scheduleId}`);
  };

  const failedText = translate("pipeline.stats.failedOf")
    .replace("{failed}", String(failingSchedule?.failed))
    .replace("{total}", String(failingSchedule?.total));

  return (
    <Wrapper>
      <div className="card">
        <div className="label">{translate("schedule.stats.runs")}</div>
        <div className="value">
          <AnimatedNumber value={countRun(listDay)} />
        </div>
        <RunBars listDay={listDay} />
      </div>

      <TopFailing
        label={translate("schedule.stats.failing")}
        title={failingSchedule?.scheduleName}
        detail={failedText}
        emptyText={translate("schedule.stats.noFailed")}
        onClick={() => onViewHistory(failingSchedule?.scheduleId!)}
      />

      <div className="card">
        <div className="label">
          <span>{translate("workflow.stats.running")}</span>
          {listWaiting.length > 0 && (
            <span
              title={listWaiting
                .map((waiting) => waiting.scheduleName)
                .join(", ")}
            >
              {listWaiting.length} {translate("workflow.stats.waiting")}
            </span>
          )}
        </div>

        <div className="value">
          <AnimatedNumber value={listActive.length} />
        </div>

        {longestRun && (
          <button
            type="button"
            className="detail link"
            title={longestRun.scheduleName}
            onClick={() => onViewHistory(longestRun.scheduleId)}
          >
            {longestRun.scheduleName} ·{" "}
            <Duration duration={now - longestRun.startedAt} />
          </button>
        )}
      </div>

      <div className="card">
        <div className="label">
          <span>{translate("schedule.nextRun")}</span>
          {pausedCount > 0 && (
            <span>
              {translate("schedule.stats.pausedCount").replace(
                "{count}",
                String(pausedCount),
              )}
            </span>
          )}
        </div>

        {nextSchedule ? (
          <div className="value">
            <Duration duration={nextSchedule.runAt - now} />
          </div>
        ) : (
          <div className="value empty">
            {translate(
              data?.isScheduleStopped
                ? "workflow.stats.scheduleStopped"
                : "workflow.stats.noSchedule",
            )}
          </div>
        )}

        {nextSchedule && (
          <button
            type="button"
            className="detail link"
            title={nextSchedule.scheduleName}
            onClick={() => onOpenSchedule(nextSchedule.scheduleId)}
          >
            {nextSchedule.scheduleName}
          </button>
        )}
      </div>
    </Wrapper>
  );
};

export default ScheduleStats;
