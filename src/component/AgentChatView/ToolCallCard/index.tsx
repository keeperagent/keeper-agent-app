import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { TOOL_KEYS } from "@/electron/constant";
import AnimatedDuration from "./AnimatedDuration";
import { useElapsedMs } from "./useElapsedMs";
import { ArrowRightIcon, DownArrowIcon } from "@/component/Icon";
import { type ToolCallState, ToolCallStateStatus } from "../util";
import {
  parseWebSearchResultItems,
  getGroupSummary,
  getGroupDurationMs,
  tryParseChart,
  HIDDEN_TOOL_NAMES,
} from "./util";
import { Wrapper } from "./style";
import ToolCallRow from "./ToolCallRow";
import FileSteps from "./FileSteps";
import { groupFileSteps, isFileTool } from "./FileSteps/util";
import { hasProgressBar } from "./WalletProgress/util";

type ToolCallGroupProps = {
  toolCalls: ToolCallState[];
  isActive?: boolean;
  extractWebStateMap?: Map<string, ToolCallStateStatus>;
  alwaysExpanded?: boolean;
  staticTodos?: boolean;
};

const ToolCallGroup = ({
  toolCalls,
  isActive,
  extractWebStateMap: globalExtractWebStateMap,
  alwaysExpanded,
  staticTodos,
}: ToolCallGroupProps) => {
  const latestWriteTodosRunId = toolCalls.findLast(
    (toolCall) => toolCall.toolName === TOOL_KEYS.WRITE_TODOS,
  )?.runId;
  const anyRunning = toolCalls.some(
    (toolCall) => toolCall.state === ToolCallStateStatus.RUNNING,
  );
  const hasChart = toolCalls.some(
    (toolCall) =>
      toolCall.toolName === TOOL_KEYS.RENDER_CHART &&
      tryParseChart(toolCall.result),
  );

  const hasPinnedResult =
    hasChart || toolCalls.some((toolCall) => hasProgressBar(toolCall.progress));

  const [expanded, setExpanded] = useState(
    () => alwaysExpanded || anyRunning || Boolean(isActive) || hasPinnedResult,
  );

  useEffect(() => {
    if (alwaysExpanded) {
      return;
    }
    if (!anyRunning && !isActive && !hasPinnedResult) {
      const timer = setTimeout(() => setExpanded(false), 5000);
      return () => clearTimeout(timer);
    }

    if (anyRunning || isActive) {
      setExpanded(true);
    }
  }, [anyRunning, isActive, hasPinnedResult, alwaysExpanded]);

  const summaryText = getGroupSummary(toolCalls, false);
  const startedTimes = toolCalls
    .map((toolCall) => toolCall.startedAt)
    .filter((startedAt): startedAt is number => typeof startedAt === "number");
  const groupStartedAt =
    startedTimes.length > 0 ? Math.min(...startedTimes) : null;
  const isCounting = anyRunning || Boolean(isActive);
  const elapsedMs = useElapsedMs(groupStartedAt, isCounting);
  const lastLiveMsRef = useRef(0);
  if (isCounting) {
    lastLiveMsRef.current = elapsedMs;
  }
  const finalMs = Math.max(
    lastLiveMsRef.current,
    getGroupDurationMs(toolCalls) || 0,
  );
  const headerMs = isCounting ? elapsedMs : finalMs;

  const hasWebSearch = toolCalls.some(
    (toolCall) =>
      (toolCall.toolName === TOOL_KEYS.WEB_SEARCH_TAVILY ||
        toolCall.toolName === TOOL_KEYS.WEB_SEARCH_EXA) &&
      parseWebSearchResultItems(
        toolCall.toolName,
        toolCall.result,
        toolCall.input,
      ).length > 0,
  );

  const extractWebStateMap =
    globalExtractWebStateMap || new Map<string, ToolCallStateStatus>();

  const visibleToolCalls = useMemo(
    () =>
      toolCalls.filter((toolCall, index) => {
        if (HIDDEN_TOOL_NAMES.has(toolCall.toolName)) {
          return false;
        }

        if (
          toolCall.toolName === TOOL_KEYS.REQUEST_APPROVAL &&
          toolCall.state === ToolCallStateStatus.DONE &&
          toolCalls
            .slice(index + 1)
            .some(
              (nextToolCall) =>
                nextToolCall.toolName === TOOL_KEYS.CONFIRM_APPROVAL,
            )
        ) {
          return false;
        }

        if (
          hasWebSearch &&
          toolCall.toolName === TOOL_KEYS.WEB_EXTRACT_TAVILY
        ) {
          return false;
        }

        if (
          toolCall.toolName === TOOL_KEYS.WRITE_TODOS &&
          latestWriteTodosRunId &&
          toolCall.runId !== latestWriteTodosRunId
        ) {
          return false;
        }

        return true;
      }),
    [toolCalls, hasWebSearch, latestWriteTodosRunId],
  );

  const visibleRunIds = new Set(
    visibleToolCalls.map((toolCall) => toolCall.runId),
  );

  const listBlock = groupFileSteps(
    toolCalls.filter(
      (toolCall) => visibleRunIds.has(toolCall.runId) || toolCall.preamble,
    ),
  );

  const handleToggle = () => {
    if (alwaysExpanded) {
      return;
    }
    setExpanded((prev) => !prev);
  };

  return (
    <Wrapper expanded={expanded}>
      <div className="group-header" onClick={handleToggle}>
        <div className="group-summary">
          <span className="summary-text">
            {summaryText}
            {groupStartedAt && (isCounting || headerMs > 0) && (
              <span className="elapsed">
                {" · "}
                <AnimatedDuration ms={headerMs} wholeSeconds={isCounting} />
              </span>
            )}
          </span>

          {!alwaysExpanded && (
            <div className="icon-wrapper">
              {expanded ? <DownArrowIcon /> : <ArrowRightIcon />}
            </div>
          )}
        </div>
      </div>

      <div className="group-content">
        <div className="group-content-inner">
          <div className="group-body">
            {listBlock.map((block, index) => {
              const [toolCall] = block;
              const isVisible = visibleRunIds.has(toolCall.runId);
              const isFileBlock = isFileTool(toolCall.toolName);

              return (
                <Fragment key={toolCall.runId}>
                  {toolCall.preamble && (
                    <div className="tool-preamble">{toolCall.preamble}</div>
                  )}
                  {isFileBlock && (
                    <FileSteps
                      listToolCall={block}
                      isLive={isCounting && index === listBlock.length - 1}
                    />
                  )}
                  {isVisible && !isFileBlock && (
                    <ToolCallRow
                      toolCall={toolCall}
                      extractWebStateMap={extractWebStateMap}
                      isGroupActive={isActive || anyRunning}
                      staticTodos={staticTodos}
                    />
                  )}
                </Fragment>
              );
            })}
          </div>

          {!anyRunning && isActive && (
            <div className="thinking-row">
              <span className="thinking-icon">
                <span className="spinner-thinking" />
              </span>
              <span className="thinking-label">Thinking</span>
            </div>
          )}
        </div>
      </div>
    </Wrapper>
  );
};

export default ToolCallGroup;
