import { Fragment } from "react";
import { Tag, Tooltip } from "antd";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AgentTaskExecutionStatus, IAgentTaskExecution } from "@/electron/type";
import { useTranslation } from "@/hook/useTranslation";
import { formatTimeToDate, formatDurationBetween } from "@/service/util";
import {
  collapseResultToOneLine,
  normalizeAgentMessageContent,
} from "@/service/agentMessageContent";
import { EMPTY_STRING } from "@/config/constant";
import StoredToolCalls from "@/component/StoredToolCalls";
import { HistoryItemWrapper } from "./style";

const statusColorMap: Record<string, string> = {
  [AgentTaskExecutionStatus.DONE]: "green",
  [AgentTaskExecutionStatus.FAILED]: "red",
  [AgentTaskExecutionStatus.INTERRUPTED]: "red",
  [AgentTaskExecutionStatus.RUNNING]: "blue",
  [AgentTaskExecutionStatus.CANCELLED]: "default",
  [AgentTaskExecutionStatus.PAUSED]: "orange",
};

type Props = {
  execution: IAgentTaskExecution;
  isExpanded: boolean;
  onToggle: () => void;
};

const HistoryItem = (props: Props) => {
  const { execution, isExpanded, onToggle } = props;
  const { translate } = useTranslation();
  const hasContent = Boolean(
    execution.result || execution.errorMessage || execution.toolCalls,
  );
  const statusColor = statusColorMap[execution.status || ""] || "default";
  const duration =
    execution.startedAt && execution.finishedAt
      ? formatDurationBetween(execution.startedAt, execution.finishedAt)
      : null;

  return (
    <HistoryItemWrapper>
      <div
        className="history-item-header"
        onClick={() => hasContent && onToggle()}
      >
        <Tag color={statusColor} className="history-item-tag">
          {execution.status}
        </Tag>

        <span className="history-item-title">
          {execution.task?.title || EMPTY_STRING}
          {(execution.attempt || 1) > 1 && ` (#${execution.attempt})`}
        </span>

        <div className="history-item-meta">
          {duration && (
            <Fragment>
              <span className="history-item-duration">{duration}</span>
              <span className="history-item-separator">·</span>
            </Fragment>
          )}
          <span className="history-item-time">
            {formatTimeToDate(Number(execution.createAt))}
          </span>

          {hasContent && (
            <span className="history-item-chevron">
              {isExpanded ? "▲" : "▼"}
            </span>
          )}
        </div>
      </div>

      {(hasContent || execution.task?.description) && (
        <div className={`history-item-body${isExpanded ? " is-expanded" : ""}`}>
          {isExpanded ? (
            <Fragment>
              {execution.task?.description && (
                <div className="task-description">
                  {execution.task.description}
                </div>
              )}

              <StoredToolCalls toolCalls={execution.toolCalls} />

              {execution.result && (
                <div className="markdown-result">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {normalizeAgentMessageContent(execution.result)}
                  </ReactMarkdown>
                </div>
              )}

              {!execution.result && execution.errorMessage && (
                <div className="error-text">{execution.errorMessage}</div>
              )}
            </Fragment>
          ) : (
            <Tooltip title={translate("agent.clickToExpand")}>
              <div
                className={`preview-text${!execution.result && execution.errorMessage ? " preview-text--error" : ""}`}
                onClick={onToggle}
              >
                {collapseResultToOneLine(
                  normalizeAgentMessageContent(
                    execution.result ||
                      execution.errorMessage ||
                      execution.task?.description ||
                      "",
                  ),
                )}
              </div>
            </Tooltip>
          )}
        </div>
      )}
    </HistoryItemWrapper>
  );
};

export default HistoryItem;
