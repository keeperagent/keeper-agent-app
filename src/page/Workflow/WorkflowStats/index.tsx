import { Fragment, useCallback, useEffect, useState } from "react";
import { connect } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { Dropdown } from "antd";
import { AnimatedNumber } from "@/component";
import {
  useGetListRunningWorkflow,
  useGetWorkflowStats,
  useTranslation,
} from "@/hook";
import { useOnExecutionUpdated } from "@/hook/pipelineExecution";
import { IRunningWorkflow } from "@/electron/type";
import { RootState } from "@/redux/store";
import { trimText } from "@/service/util";
import { EMPTY_STRING } from "@/config/constant";
import { OptionWrapper } from "@/page/Campaign/CampaignView/style";
import { Wrapper } from "@/component/StatCards/style";

const REFRESH_TIME_MS = 30_000;

const getDurationParts = (duration: number) => {
  const minutes = Math.floor(duration / 60_000);
  if (minutes < 60) {
    return [{ value: minutes, unit: "m" }];
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return [
      { value: hours, unit: "h" },
      { value: minutes % 60, unit: "m" },
    ];
  }
  return [{ value: Math.floor(hours / 24), unit: "d" }];
};

type IProps = {
  listRunningWorkflow: IRunningWorkflow[];
};

const WorkflowStats = (props: IProps) => {
  const { listRunningWorkflow } = props;
  const { translate } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data, getWorkflowStats } = useGetWorkflowStats();
  const { getListRunningWorkflow } = useGetListRunningWorkflow();
  const [now, setNow] = useState(Date.now());
  const nextRunAt = data?.nextRun?.runAt || 0;

  useEffect(() => {
    getWorkflowStats();
    getListRunningWorkflow();
  }, []);

  const onExecutionUpdated = useCallback(() => {
    getWorkflowStats();
  }, []);
  useOnExecutionUpdated(onExecutionUpdated);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      getWorkflowStats();
    }, REFRESH_TIME_MS);
    return () => clearInterval(timer);
  }, []);

  const listDay = data?.listDay || [];
  const successTotal = listDay.reduce((total, day) => total + day.success, 0);
  const failedTotal = listDay.reduce((total, day) => total + day.failed, 0);
  const runTotal = successTotal + failedTotal;
  const maxDayTotal = Math.max(
    1,
    ...listDay.map((day) => day.success + day.failed),
  );

  const profileTotal = data?.profileTotal || 0;
  const profileSuccess = data?.profileSuccess || 0;
  const profileFailed = profileTotal - profileSuccess;

  const listActive = listRunningWorkflow.filter(
    (running) => !running.isWaiting,
  );
  const listWaiting = listRunningWorkflow.filter(
    (running) => running.isWaiting,
  );
  const longestRun = [...listActive].sort(
    (first, second) => first.startedAt - second.startedAt,
  )[0];

  const onOpenWorkflow = (workflowId?: number) => {
    navigate(`${pathname}?workflowId=${workflowId}`);
  };

  const waitingItems = listWaiting.map((waiting, index) => ({
    key: waiting.runId,
    label: (
      <OptionWrapper onClick={() => onOpenWorkflow(waiting.workflowId)}>
        <div className="name">
          {index + 1}. {waiting.workflowName || `#${waiting.workflowId}`}
        </div>

        <div className="description">
          {trimText(waiting.workflowNote || "", 60) || EMPTY_STRING}
        </div>
      </OptionWrapper>
    ),
  }));

  const getNextRunText = (): string => {
    if (data?.isScheduleStopped) {
      return translate("workflow.stats.scheduleStopped");
    }
    if (!data?.nextRun) {
      return translate("workflow.stats.noSchedule");
    }
    return `${data.nextRun.workflowName} · ${data.nextRun.scheduleName}`;
  };
  const hasNextRun = Boolean(data?.nextRun) && !data?.isScheduleStopped;

  const renderDuration = (duration: number) => {
    if (duration < 60_000) {
      return "<1m";
    }
    return (
      <span>
        {getDurationParts(duration).map((part, index) => (
          <Fragment key={part.unit}>
            {index > 0 && " "}
            <AnimatedNumber value={part.value} />
            {part.unit}
          </Fragment>
        ))}
      </span>
    );
  };

  return (
    <Wrapper>
      <div className="card">
        <div className="label">
          <span>{translate("workflow.stats.runs")}</span>
        </div>

        <div className="value">
          <AnimatedNumber value={runTotal} />
        </div>

        {runTotal > 0 && (
          <div className="chart-row">
            <div className="bars">
              {listDay.map((day) => (
                <div
                  key={day.date}
                  className="bar"
                  title={`${dayjs(day.date).format("DD/MM")}: ${day.success} ${translate("workflow.stats.passed")}, ${day.failed} ${translate("workflow.stats.failed")}`}
                >
                  {day.failed > 0 && (
                    <span
                      className="failed"
                      style={{ height: `${(day.failed / maxDayTotal) * 100}%` }}
                    />
                  )}
                  {day.success > 0 && (
                    <span
                      className="success"
                      style={{
                        height: `${(day.success / maxDayTotal) * 100}%`,
                      }}
                    />
                  )}
                  {day.success + day.failed === 0 && (
                    <span className="empty-bar" />
                  )}
                </div>
              ))}
            </div>

            <span className="rate">
              {Math.floor((successTotal / runTotal) * 100)}%{" "}
              {translate("workflow.stats.passed")}
            </span>
          </div>
        )}
      </div>

      <div className="card">
        <div className="label">{translate("workflow.stats.profiles")}</div>

        <div className="value">
          <AnimatedNumber value={profileTotal} />
          {profileTotal > 0 && (
            <div className="ratio">
              {profileSuccess > 0 && (
                <span
                  className="success"
                  style={{ flexGrow: profileSuccess }}
                />
              )}
              {profileFailed > 0 && (
                <span className="failed" style={{ flexGrow: profileFailed }} />
              )}
            </div>
          )}
        </div>

        {profileTotal > 0 && (
          <div className="detail">
            {profileSuccess.toLocaleString()}{" "}
            {translate("workflow.stats.passed")}
            {profileFailed > 0 &&
              ` · ${profileFailed.toLocaleString()} ${translate("workflow.stats.failed")}`}
          </div>
        )}
      </div>

      <div className="card">
        <div className="label">
          <span>{translate("workflow.stats.running")}</span>
          {listWaiting.length > 0 && (
            <Dropdown
              menu={{
                items: waitingItems,
                style: { maxHeight: "32rem", overflowY: "auto" },
              }}
              placement="bottomRight"
            >
              <button type="button" className="waiting">
                {listWaiting.length} {translate("workflow.stats.waiting")} ▾
              </button>
            </Dropdown>
          )}
        </div>

        <div className="value">
          <AnimatedNumber value={listActive.length} />
        </div>

        {longestRun && (
          <button
            type="button"
            className="detail link"
            title={longestRun.workflowName}
            onClick={() => onOpenWorkflow(longestRun.workflowId)}
          >
            {longestRun.workflowName} ·{" "}
            {renderDuration(now - longestRun.startedAt)}
          </button>
        )}
      </div>

      <div className="card">
        <div className="label">{translate("workflow.stats.nextScheduled")}</div>
        <div className={`value ${hasNextRun ? "" : "empty"}`}>
          {hasNextRun ? renderDuration(nextRunAt - now) : getNextRunText()}
        </div>

        {hasNextRun && (
          <button
            type="button"
            className="detail link"
            title={getNextRunText()}
            onClick={() => onOpenWorkflow(data?.nextRun?.workflowId)}
          >
            {getNextRunText()}
          </button>
        )}
      </div>
    </Wrapper>
  );
};

export default connect((state: RootState) => ({
  listRunningWorkflow: state?.WorkflowRunner?.listRunningWorkflow || [],
}))(WorkflowStats);
