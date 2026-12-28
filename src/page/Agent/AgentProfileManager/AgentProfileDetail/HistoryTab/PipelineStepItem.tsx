import { Fragment } from "react";
import { Tag } from "antd";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AgentScheduleStatus, IPipelineExecutionStep } from "@/electron/type";
import { formatTimeToDate } from "@/service/util";
import { normalizeAgentMessageContent } from "@/service/agentMessageContent";
import StoredToolCalls from "@/component/StoredToolCalls";
import { HistoryItemWrapper } from "./HistoryItem/style";

export const statusColorMap: Record<string, string> = {
  [AgentScheduleStatus.SUCCESS]: "green",
  [AgentScheduleStatus.ERROR]: "red",
  [AgentScheduleStatus.INTERRUPTED]: "red",
  [AgentScheduleStatus.RUNNING]: "blue",
  [AgentScheduleStatus.SKIPPED]: "default",
};

type Props = {
  step: IPipelineExecutionStep;
  isExpanded: boolean;
  onToggle: () => void;
};

const PipelineStepItem = ({ step, isExpanded, onToggle }: Props) => {
  const execution = step.pipelineExecution;
  const hasContent = Boolean(
    step.result || step.errorMessage || step.toolCalls,
  );

  return (
    <HistoryItemWrapper>
      <div
        className="history-item-header"
        onClick={() => hasContent && onToggle()}
      >
        <Tag color={statusColorMap[step.status || ""] || "default"}>
          {step.status}
        </Tag>
        <span>{execution?.pipeline?.name}</span>
        <span className="history-item-time">
          {formatTimeToDate(Number(step.createAt))}
        </span>
        {hasContent && (
          <span className="history-item-chevron">{isExpanded ? "▲" : "▼"}</span>
        )}
      </div>

      {hasContent && isExpanded && (
        <div className="history-item-body is-expanded">
          <Fragment>
            <StoredToolCalls toolCalls={step.toolCalls} />
            {step.result && (
              <div className="markdown-result">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {normalizeAgentMessageContent(step.result)}
                </ReactMarkdown>
              </div>
            )}
            {step.errorMessage && (
              <div className="error-text">{step.errorMessage}</div>
            )}
          </Fragment>
        </div>
      )}
    </HistoryItemWrapper>
  );
};

export default PipelineStepItem;
