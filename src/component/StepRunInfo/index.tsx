import { Fragment, ReactNode, useEffect, useState } from "react";
import { Popover } from "antd";
import { useTranslation } from "@/hook";
import { AgentScheduleStatus, IRunSummary } from "@/electron/type";
import { DurationIcon } from "@/component/Icon";
import MarkdownContent from "@/component/MarkdownContent";
import { formatTimeToDate, formatDurationBetween } from "@/service/util";
import { normalizeAgentMessageContent } from "@/service/agentMessageContent";
import { IconButton, DurationWrapper } from "./style";

const lastLogStatusColorMap: Record<string, string> = {
  [AgentScheduleStatus.SUCCESS]: "var(--color-success)",
  [AgentScheduleStatus.ERROR]: "var(--color-error)",
  [AgentScheduleStatus.INTERRUPTED]: "var(--color-error)",
  [AgentScheduleStatus.RUNNING]: "var(--color-blue)",
  [AgentScheduleStatus.SKIPPED]: "var(--color-text-secondary)",
};

type IProps = {
  lastLog?: IRunSummary | null;
  children?: ReactNode;
};

const StepRunInfo = ({ lastLog, children }: IProps) => {
  const { translate } = useTranslation();
  const [elapsedMs, setElapsedMs] = useState(0);

  const isRunning = lastLog?.status === AgentScheduleStatus.RUNNING;
  const startedAt = lastLog?.startedAt;
  const finishedAt = lastLog?.finishedAt;

  useEffect(() => {
    if (!isRunning || !startedAt) {
      return;
    }

    setElapsedMs(Date.now() - startedAt);
    const timer = setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 1000);

    return () => clearInterval(timer);
  }, [isRunning, startedAt]);

  if (!lastLog) {
    return null;
  }

  const lastLogText = normalizeAgentMessageContent(
    lastLog.result || lastLog.errorMessage || "",
  );

  const renderDuration = () => (
    <DurationWrapper>
      {Boolean(startedAt) && (
        <div className="item">
          <div className="label">
            <div
              className="icon"
              style={{ backgroundColor: "var(--color-success)" }}
            />
            <span>{translate("campaign.startTime")}:</span>
          </div>
          <div className="value">{formatTimeToDate(startedAt!)}</div>
        </div>
      )}

      {isRunning && startedAt ? (
        <div className="item">
          <div className="label">
            <div
              className="icon"
              style={{ backgroundColor: "var(--color-blue)" }}
            />
            <span>{translate("schedule.runningFor")}:</span>
          </div>

          <div className="value">
            {formatDurationBetween(startedAt, startedAt + elapsedMs)}
          </div>
        </div>
      ) : (
        <Fragment>
          <div className="item">
            <div className="label">
              <div
                className="icon"
                style={{ backgroundColor: "var(--color-error)" }}
              />
              <span>{translate("campaign.endTime")}:</span>
            </div>

            <div className="value">
              {Boolean(finishedAt) && startedAt! < finishedAt!
                ? formatTimeToDate(finishedAt!)
                : ""}
            </div>
          </div>

          <div className="item">
            <div className="label">
              <div
                className="icon"
                style={{ backgroundColor: "var(--color-blue)" }}
              />
              <span>{translate("campaign.duration")}:</span>
            </div>

            <div className="value">
              {startedAt && finishedAt && finishedAt > startedAt
                ? formatDurationBetween(startedAt, finishedAt)
                : ""}
            </div>
          </div>
        </Fragment>
      )}

      <div className="divider" />

      <div className="item">
        <div className="label">
          <div
            className="icon"
            style={{
              backgroundColor:
                lastLogStatusColorMap[lastLog.status || ""] ||
                "var(--color-text-secondary)",
            }}
          />
          <span>{translate("schedule.lastStatus")}:</span>
        </div>
        <div className="value">{lastLog.status}</div>
      </div>

      {lastLogText && (
        <div className="item log-markdown">
          <MarkdownContent content={lastLogText} />
        </div>
      )}
    </DurationWrapper>
  );

  return (
    <Popover content={renderDuration()} trigger="hover" placement="bottomLeft">
      {children || (
        <IconButton onClick={(e) => e.stopPropagation()}>
          <DurationIcon color={lastLogStatusColorMap[lastLog.status || ""]} />
        </IconButton>
      )}
    </Popover>
  );
};

export default StepRunInfo;
