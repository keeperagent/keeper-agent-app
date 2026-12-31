import { useState } from "react";
import { Tooltip } from "antd";
import { ArrowRightIcon } from "@/component/Icon";
import { type ToolCallState, ToolCallStateStatus } from "../../util";
import { ToolCallRowWrapper } from "../ToolCallRow/style";
import RollingText from "./RollingText";
import { getFileStepLines, getFileStepsText } from "./util";
import { Wrapper } from "./style";

type IProps = {
  listToolCall: ToolCallState[];
  isLive: boolean;
};

const FileSteps = (props: IProps) => {
  const { listToolCall, isLive } = props;
  const [isExpanded, setExpanded] = useState(false);

  const { label, names } = getFileStepsText(listToolCall, isLive);
  const listLine = getFileStepLines(listToolCall);
  const listError = listLine.filter((line) => line.error);
  const isRunning = listToolCall.some(
    (toolCall) => toolCall.state === ToolCallStateStatus.RUNNING,
  );

  return (
    <ToolCallRowWrapper>
      <span className="tool-icon">📄</span>

      <Wrapper $isExpanded={isExpanded}>
        <button
          type="button"
          className="tool-row-header step-line"
          onClick={() => setExpanded(!isExpanded)}
          aria-expanded={isExpanded}
        >
          <span className="tool-row-top">
            <span
              className={`tool-name step-label ${isLive ? "tool-name--running" : ""}`}
            >
              {label}
            </span>
            <RollingText text={names} />

            {isRunning && (
              <span className="tool-status">
                <span className="pulse-dot" />
              </span>
            )}
            {listError.length > 0 && (
              <Tooltip
                title={
                  <div style={{ maxHeight: "25rem", overflowY: "auto" }}>
                    {listError.map(({ detail, error }) => (
                      <div key={detail}>
                        {detail}: {error}
                      </div>
                    ))}
                  </div>
                }
              >
                <span className="error-mark">✗</span>
              </Tooltip>
            )}
            <ArrowRightIcon className="step-arrow" width={14} height={14} />
          </span>
        </button>

        <div className="step-detail" aria-hidden={!isExpanded}>
          <div className="step-detail-inner">
            {listLine.map(({ detail, count, error }) => (
              <div key={detail} className="step-detail-line">
                <span className="step-path">{detail}</span>
                {count > 1 && <span>×{count}</span>}
                {error && <span className="step-detail-error">✗</span>}
              </div>
            ))}
          </div>
        </div>
      </Wrapper>
    </ToolCallRowWrapper>
  );
};

export default FileSteps;
