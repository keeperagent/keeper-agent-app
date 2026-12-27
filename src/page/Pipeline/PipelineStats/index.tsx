import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatedNumber } from "@/component";
import Duration from "@/component/StatCards/Duration";
import RunBars, { countRun } from "@/component/StatCards/RunBars";
import TopFailing from "@/component/StatCards/TopFailing";
import { Wrapper } from "@/component/StatCards/style";
import {
  useGetPipelineStats,
  useOnExecutionUpdated,
  useTranslation,
} from "@/hook";

const REFRESH_TIME_MS = 30_000;

const PipelineStats = () => {
  const { translate } = useTranslation();
  const navigate = useNavigate();
  const { data, getPipelineStats } = useGetPipelineStats();
  const [now, setNow] = useState(Date.now());

  const refresh = useCallback(() => {
    setNow(Date.now());
    getPipelineStats();
  }, []);
  useOnExecutionUpdated(refresh);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_TIME_MS);
    return () => clearInterval(timer);
  }, []);

  const listDay = data?.listDay || [];
  const failingStep = data?.failingStep;
  const listActive = (data?.listRunning || []).filter(
    (running) => !running.isWaiting,
  );
  const listWaiting = (data?.listRunning || []).filter(
    (running) => running.isWaiting,
  );
  const longestRun = listActive[0]; // the backend sorts them by start time
  const nextRun = data?.isScheduleStopped ? null : data?.nextRun;

  const onViewHistory = (pipelineId: number) => {
    navigate(`/dashboard/pipeline?mode=HISTORY&pipelineId=${pipelineId}`);
  };

  const onOpenPipeline = (pipelineId: number) => {
    navigate(`/dashboard/pipeline?pipelineId=${pipelineId}`);
  };

  const getStepText = (): string => {
    if (longestRun?.stepIndex === undefined) {
      return "";
    }
    const text = translate("pipeline.stepOf")
      .replace("{current}", String(longestRun.stepIndex + 1))
      .replace("{total}", String(longestRun.totalSteps));
    return ` · ${text}`;
  };

  const getFailedText = (): string =>
    translate("pipeline.stats.failedOf")
      .replace("{failed}", String(failingStep?.failed))
      .replace("{total}", String(failingStep?.total));

  return (
    <Wrapper>
      <div className="card">
        <div className="label">{translate("pipeline.stats.runs")}</div>
        <div className="value">
          <AnimatedNumber value={countRun(listDay)} />
        </div>
        <RunBars listDay={listDay} />
      </div>

      <TopFailing
        label={translate("pipeline.stats.failingStep")}
        title={failingStep?.stepName}
        detail={`${failingStep?.pipelineName} · ${getFailedText()}`}
        emptyText={translate("pipeline.stats.noFailedStep")}
        onClick={() => onViewHistory(failingStep?.pipelineId!)}
      />

      <div className="card">
        <div className="label">
          <span>{translate("workflow.stats.running")}</span>
          {listWaiting.length > 0 && (
            <span
              title={listWaiting
                .map((waiting) => waiting.pipelineName)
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
            title={longestRun.pipelineName}
            onClick={() => onViewHistory(longestRun.pipelineId)}
          >
            {longestRun.pipelineName}
            {getStepText()} · <Duration duration={now - longestRun.startedAt} />
          </button>
        )}
      </div>

      <div className="card">
        <div className="label">{translate("workflow.stats.nextScheduled")}</div>
        {nextRun ? (
          <div className="value">
            <Duration duration={nextRun.runAt - now} />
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

        {nextRun && (
          <button
            type="button"
            className="detail link"
            title={`${nextRun.targetName} · ${nextRun.scheduleName}`}
            onClick={() => onOpenPipeline(nextRun.targetId)}
          >
            {nextRun.targetName} · {nextRun.scheduleName}
          </button>
        )}
      </div>
    </Wrapper>
  );
};

export default PipelineStats;
