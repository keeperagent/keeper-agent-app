import { Fragment, lazy, Suspense, useMemo } from "react";
import { Tooltip } from "antd";
import MarkdownContent from "@/component/MarkdownContent";
import { TOOL_KEYS } from "@/electron/constant";
import { type ToolCallState, ToolCallStateStatus } from "../../util";
import {
  getToolIcon,
  getToolLabel,
  getSummaryPairs,
  parseWebSearchResultItems,
  getCodeContent,
  looksLikeMarkdown,
  parseTodos,
  tryParseChart,
  SEARCH_TOOL_NAMES,
  TodoItemStatus,
  getProcessorTypes,
} from "../util";
import TodoList from "../TodoList";
import WebSearchResult from "../WebSearchResult";
import AnimatedDuration from "../AnimatedDuration";
import { useElapsedMs } from "../useElapsedMs";
import { ToolCallRowWrapper } from "./style";

const ChartResult = lazy(() => import("../ChartResult"));
const CodeEditor = lazy(() => import("@/component/CodeEditor"));

const parseIsRejected = (result: string | undefined): boolean => {
  try {
    return JSON.parse(result || "")?.status === "rejected";
  } catch {
    return false;
  }
};

const formatTaskToolPrimaryLabel = (label: string) => {
  const suffix = [" subagent", " agent"].find((suffix) =>
    label.toLowerCase().endsWith(suffix),
  );
  if (!suffix) {
    return label;
  }

  return (
    <Fragment>
      {label.slice(0, -suffix.length)}
      <span className="tool-name-dim">{suffix}</span>
    </Fragment>
  );
};

type ToolCallRowProps = {
  toolCall: ToolCallState;
  extractWebStateMap?: Map<string, ToolCallStateStatus>;
  isGroupActive?: boolean;
  staticTodos?: boolean;
};

const MAX_TYPE_CHIPS = 6;

const ToolCallRow = ({
  toolCall,
  extractWebStateMap,
  isGroupActive,
  staticTodos,
}: ToolCallRowProps) => {
  const isRunning = toolCall.state === ToolCallStateStatus.RUNNING;
  const runningMs = useElapsedMs(toolCall.startedAt, isRunning);
  const chartData = useMemo(
    () =>
      toolCall.toolName === TOOL_KEYS.RENDER_CHART &&
      toolCall.state === ToolCallStateStatus.DONE
        ? tryParseChart(toolCall.result)
        : null,
    [toolCall.toolName, toolCall.state, toolCall.result],
  );

  const summaryPairs = getSummaryPairs(toolCall.toolName, toolCall.input);
  const webSearchResultItems = parseWebSearchResultItems(
    toolCall.toolName,
    toolCall.result,
    toolCall.input,
  );
  const isSearchTool = SEARCH_TOOL_NAMES.has(toolCall.toolName);
  const isTaskTool = toolCall.toolName === TOOL_KEYS.TASK;
  const codeContent = getCodeContent(
    toolCall.toolName,
    toolCall.input,
    toolCall.result,
  );

  const rawTodos =
    toolCall.toolName === TOOL_KEYS.WRITE_TODOS
      ? parseTodos(toolCall.input)
      : null;

  const todos =
    rawTodos && staticTodos
      ? rawTodos.map((todo) => ({ ...todo, status: TodoItemStatus.PENDING }))
      : rawTodos;

  const isRejected =
    toolCall.toolName === TOOL_KEYS.CONFIRM_APPROVAL &&
    parseIsRejected(toolCall.result);
  const toolIcon = isRejected ? "✗" : getToolIcon(toolCall.toolName);

  let primaryLabel = "";
  if (isSearchTool && summaryPairs.length > 0) {
    primaryLabel = summaryPairs[0].value;
  } else if (isTaskTool && summaryPairs.length > 0) {
    primaryLabel = getToolLabel(summaryPairs[0].value);
  } else {
    primaryLabel = getToolLabel(toolCall.toolName);
  }

  // Reading workflow processors, each type as a code-style chip
  const processorTypes = getProcessorTypes(toolCall);
  const shownTypes = processorTypes.slice(0, MAX_TYPE_CHIPS);
  const hiddenTypeCount = processorTypes.length - shownTypes.length;

  let secondarySummary = "";
  if (!isSearchTool && processorTypes.length === 0) {
    secondarySummary = isTaskTool
      ? summaryPairs
          .slice(1)
          .map((pair) => pair.value)
          .join(" · ")
      : summaryPairs.map((pair) => pair.value).join(" · ");
  }

  return (
    <ToolCallRowWrapper>
      <span className={`tool-icon${isRejected ? " tool-icon--error" : ""}`}>
        {toolIcon}
      </span>

      <div className="tool-row-header">
        <div className="tool-row-top">
          <span
            className={`tool-name${toolCall.state === ToolCallStateStatus.RUNNING ? " tool-name--running" : ""}`}
          >
            {isTaskTool
              ? formatTaskToolPrimaryLabel(primaryLabel)
              : primaryLabel}
          </span>

          <div className="tool-status">
            {isRunning && <span className="pulse-dot" />}

            {isRunning && typeof toolCall.startedAt === "number" && (
              <span className="tool-duration">
                <AnimatedDuration ms={runningMs} wholeSeconds />
              </span>
            )}

            {!isRunning &&
              typeof toolCall.startedAt === "number" &&
              typeof toolCall.endedAt === "number" && (
                <span className="tool-duration">
                  <AnimatedDuration
                    ms={toolCall.endedAt - toolCall.startedAt}
                  />
                </span>
              )}

            {toolCall.state === ToolCallStateStatus.DONE &&
              webSearchResultItems.length > 0 && (
                <span className="result-count">
                  {webSearchResultItems.length} results
                </span>
              )}

            {todos && todos.length > 0 && isGroupActive && (
              <span className="todo-counter">
                {
                  todos.filter(
                    (todo) => todo.status === TodoItemStatus.COMPLETED,
                  ).length
                }
                /{todos.length} done
              </span>
            )}

            {toolCall.state === ToolCallStateStatus.ERROR && (
              <Tooltip
                title={
                  <div style={{ maxHeight: "25rem", overflowY: "auto" }}>
                    {toolCall.result || "Unknown error"}
                  </div>
                }
                placement="top"
              >
                <span className="error-mark">✗</span>
              </Tooltip>
            )}
          </div>
        </div>

        {shownTypes.length > 0 && (
          <div className="input-summary type-chips">
            {shownTypes.map((type) => (
              <code className="type-chip" key={type}>
                {type}
              </code>
            ))}
            {hiddenTypeCount > 0 && (
              <span className="type-more">+{hiddenTypeCount}</span>
            )}
          </div>
        )}
        {secondarySummary &&
          (looksLikeMarkdown(secondarySummary) ? (
            <div className="input-summary input-summary-md">
              <MarkdownContent content={secondarySummary} />
            </div>
          ) : (
            <span className="input-summary">{secondarySummary}</span>
          ))}
      </div>

      {codeContent && (
        <Suspense fallback={null}>
          <CodeEditor
            value={codeContent}
            language="javascript"
            readOnly
            height="auto"
            fontSize={12}
            className="code-block"
          />
        </Suspense>
      )}

      {webSearchResultItems.length > 0 && (
        <WebSearchResult
          items={webSearchResultItems}
          extractWebStateMap={extractWebStateMap}
        />
      )}

      {chartData && (
        <Suspense fallback={null}>
          <ChartResult option={chartData.option} height={chartData.height} />
        </Suspense>
      )}

      {todos && todos?.length > 0 && <TodoList todos={todos} />}
    </ToolCallRowWrapper>
  );
};

export default ToolCallRow;
