import { getToolDisplayName, TOOL_KEYS } from "@/electron/constant";
import { TodoItemStatus } from "@/electron/type";
import { type ToolCallState, ToolCallStateStatus, stripContext } from "../util";

export { TodoItemStatus };

export type ToolRendererConfig = {
  icon: string;
  label?: string;
  summaryFields?: string[];
  skipFields?: string[];
};

const CHECKING_RESULT: ToolRendererConfig = {
  icon: "✅",
  label: "Checking the result",
  summaryFields: [],
};
const PREPARING_PROPOSAL: ToolRendererConfig = {
  icon: "✨",
  label: "Preparing the proposal",
  summaryFields: [],
};

const toolRenderers: Record<string, ToolRendererConfig> = {
  // Workflow Agent tools
  [TOOL_KEYS.GET_EDITOR_CONTEXT]: {
    icon: "🔎",
    label: "Reading your setup",
    summaryFields: [],
  },
  [TOOL_KEYS.LIST_WALLET_EXTENSIONS]: {
    icon: "🔎",
    label: "Checking your wallet extensions",
    summaryFields: [],
  },
  [TOOL_KEYS.LIST_NODE_ENDPOINT_GROUPS]: {
    icon: "🔎",
    label: "Checking your RPC endpoints",
    summaryFields: [],
  },
  [TOOL_KEYS.LIST_AVAILABLE_VARIABLES]: {
    icon: "🔎",
    label: "Reading available variables",
    summaryFields: [],
  },
  [TOOL_KEYS.GET_CURRENT_WORKFLOW]: {
    icon: "📄",
    label: "Reading the workflow",
    summaryFields: [],
  },
  [TOOL_KEYS.LIST_REFERENCE_WORKFLOWS]: {
    icon: "📚",
    label: "Listing reference workflows",
    summaryFields: [],
  },
  [TOOL_KEYS.GET_REFERENCE_WORKFLOW]: {
    icon: "📚",
    label: "Reading a reference workflow",
    summaryFields: [],
  },
  [TOOL_KEYS.SEARCH_PROCESSORS]: {
    icon: "🧩",
    label: "Searching processors",
    summaryFields: ["searches"],
  },
  [TOOL_KEYS.GET_PROCESSOR]: {
    icon: "🧩",
    label: "Reading processors",
    summaryFields: ["types"],
  },
  [TOOL_KEYS.ASK_USER]: {
    icon: "💬",
    label: "Waiting for your answers",
    summaryFields: [],
    skipFields: ["questions"], // shown in the chat
  },
  [TOOL_KEYS.SUBMIT_PLAN]: {
    icon: "📝",
    label: "Waiting for plan approval",
    summaryFields: [],
    // shown in the chat
    skipFields: [
      "sections",
      "variables",
      "assumptions",
      "risks",
      "allowedHosts",
    ],
  },
  [TOOL_KEYS.VALIDATE_GRAPH]: CHECKING_RESULT,
  [TOOL_KEYS.VALIDATE_PATCH]: CHECKING_RESULT,
  [TOOL_KEYS.PROPOSE_GRAPH]: PREPARING_PROPOSAL,
  [TOOL_KEYS.PROPOSE_PATCH]: PREPARING_PROPOSAL,
  [TOOL_KEYS.BROWSER_SESSION_START]: {
    icon: "🌐",
    label: "Opening the browser",
    summaryFields: [],
  },
  [TOOL_KEYS.BROWSER_OBSERVE]: {
    icon: "🌐",
    label: "Reading the page",
    summaryFields: [],
  },
  [TOOL_KEYS.BROWSER_ACT]: {
    icon: "🌐",
    label: "Clicking or typing on the page",
    summaryFields: [],
  },
  [TOOL_KEYS.BROWSER_GOTO]: {
    icon: "🌐",
    label: "Opening another page",
    summaryFields: [],
  },
  [TOOL_KEYS.BROWSER_WALLET_POPUP]: {
    icon: "🌐",
    label: "Answering the wallet popup",
    summaryFields: [],
  },
  [TOOL_KEYS.BROWSER_SESSION_END]: {
    icon: "🌐",
    label: "Closing the browser",
    summaryFields: [],
  },

  [TOOL_KEYS.TRANSACTION_AGENT]: { icon: "⚡", summaryFields: [] },
  [TOOL_KEYS.CODE_EXECUTION_AGENT]: { icon: "💻", summaryFields: [] },
  [TOOL_KEYS.RESEARCH_AGENT]: { icon: "🧭", summaryFields: [] },
  [TOOL_KEYS.WORKFLOW_AGENT]: { icon: "⚙️", summaryFields: [] },
  [TOOL_KEYS.SCHEDULER_AGENT]: { icon: "⏱️", summaryFields: [] },
  [TOOL_KEYS.TASK_MANAGEMENT_AGENT]: { icon: "📌", summaryFields: [] },
  [TOOL_KEYS.VISUALIZATION_AGENT]: { icon: "📊", summaryFields: [] },

  [TOOL_KEYS.WRITE_TODOS]: {
    icon: "📋",
    label: "Todo list",
    summaryFields: [],
    skipFields: ["todos"],
  },
  [TOOL_KEYS.LS]: { icon: "📁", summaryFields: ["path"] },
  [TOOL_KEYS.READ_FILE]: { icon: "📄", summaryFields: ["path"] },
  [TOOL_KEYS.WRITE_FILE]: { icon: "✏️", summaryFields: ["path"] },
  [TOOL_KEYS.GREP]: { icon: "🔎", summaryFields: ["pattern", "path"] },
  [TOOL_KEYS.FIND]: { icon: "🔎", summaryFields: ["pattern", "path"] },
  [TOOL_KEYS.EXECUTE]: { icon: "▶️", summaryFields: ["command"] },
  [TOOL_KEYS.TASK]: {
    icon: "🤖",
    summaryFields: ["subagent_type", "description"],
  },

  [TOOL_KEYS.SWAP_ON_JUPITER]: {
    icon: "🪐",
    summaryFields: [
      "inputMint",
      "outputMint",
      "amount",
      "totalAmount",
      "maxAmount",
    ],
  },
  [TOOL_KEYS.SWAP_ON_KYBERSWAP]: {
    icon: "💱",
    summaryFields: [
      "tokenIn",
      "tokenOut",
      "amount",
      "totalAmount",
      "maxAmount",
    ],
  },
  [TOOL_KEYS.TRANSFER_SOLANA_TOKEN]: {
    icon: "💸",
    summaryFields: ["to", "amount", "mint"],
  },
  [TOOL_KEYS.GET_SOLANA_TOKEN_BALANCE]: {
    icon: "🔷",
    summaryFields: ["walletAddress", "mint"],
  },
  [TOOL_KEYS.GET_EVM_TOKEN_BALANCE]: {
    icon: "🔷",
    summaryFields: ["walletAddress", "tokenAddress"],
  },
  [TOOL_KEYS.GET_TOKEN_PRICE]: {
    icon: "📈",
    summaryFields: ["symbol", "mint"],
  },
  [TOOL_KEYS.LAUNCH_PUMPFUN_TOKEN]: {
    icon: "🚀",
    summaryFields: ["name", "symbol"],
  },
  [TOOL_KEYS.BROADCAST_TRANSACTION_EVM]: {
    icon: "⚡",
    summaryFields: ["to", "value"],
  },
  [TOOL_KEYS.BROADCAST_TRANSACTION_SOLANA]: {
    icon: "⚡",
    summaryFields: ["to", "amount"],
  },

  [TOOL_KEYS.WRITE_JAVASCRIPT]: { icon: "📜", summaryFields: [] },
  [TOOL_KEYS.EXECUTE_JAVASCRIPT]: { icon: "▶️", summaryFields: [] },

  [TOOL_KEYS.SEARCH_CAMPAIGNS]: { icon: "📂", summaryFields: ["query"] },
  [TOOL_KEYS.SEARCH_WORKFLOWS]: { icon: "⚙️", summaryFields: ["query"] },
  [TOOL_KEYS.RUN_WORKFLOW]: {
    icon: "🔁",
    summaryFields: ["workflowId", "campaignId"],
  },
  [TOOL_KEYS.STOP_WORKFLOW]: { icon: "⏹️", summaryFields: ["workflowId"] },
  [TOOL_KEYS.CHECK_WORKFLOW_STATUS]: {
    icon: "🔍",
    summaryFields: ["workflowId"],
  },

  [TOOL_KEYS.WEB_SEARCH_TAVILY]: { icon: "🌐", summaryFields: ["query"] },
  [TOOL_KEYS.WEB_SEARCH_EXA]: { icon: "🌐", summaryFields: ["query"] },
  [TOOL_KEYS.WEB_EXTRACT_TAVILY]: {
    icon: "🌐",
    summaryFields: ["urls", "url"],
  },
  [TOOL_KEYS.FIND_SIMILAR_EXA]: { icon: "🌐", summaryFields: ["url", "query"] },

  [TOOL_KEYS.CREATE_AGENT_SCHEDULE]: {
    icon: "📅",
    summaryFields: ["name", "cronExpression"],
  },
  [TOOL_KEYS.LIST_AGENT_SCHEDULES]: { icon: "🗓️", summaryFields: [] },
  [TOOL_KEYS.UPDATE_AGENT_SCHEDULE]: {
    icon: "🖊️",
    summaryFields: ["scheduleId"],
  },
  [TOOL_KEYS.DELETE_AGENT_SCHEDULE]: {
    icon: "🗑️",
    summaryFields: ["scheduleId"],
  },
  [TOOL_KEYS.PAUSE_AGENT_SCHEDULE]: {
    icon: "⏸️",
    summaryFields: ["scheduleId"],
  },
  [TOOL_KEYS.RESUME_AGENT_SCHEDULE]: {
    icon: "▶️",
    summaryFields: ["scheduleId"],
  },
  [TOOL_KEYS.RUN_AGENT_SCHEDULE_NOW]: {
    icon: "⚡",
    summaryFields: ["scheduleId"],
  },

  [TOOL_KEYS.LIST_AGENT_TASKS]: { icon: "📌", summaryFields: [] },
  [TOOL_KEYS.GET_AGENT_TASK]: { icon: "🔖", summaryFields: ["taskId"] },
  [TOOL_KEYS.CREATE_AGENT_TASK]: { icon: "➕", summaryFields: ["title"] },
  [TOOL_KEYS.UPDATE_AGENT_TASK]: {
    icon: "🖊️",
    summaryFields: ["taskId", "status"],
  },
  [TOOL_KEYS.DELETE_AGENT_TASK]: { icon: "🗑️", summaryFields: ["taskId"] },

  [TOOL_KEYS.CALCULATE]: { icon: "🔢", summaryFields: ["expression"] },
  [TOOL_KEYS.REQUEST_APPROVAL]: {
    icon: "🔐",
    label: "Approval",
    summaryFields: [],
  },
  [TOOL_KEYS.CONFIRM_APPROVAL]: {
    icon: "🔐",
    label: "Approval",
    summaryFields: ["plan"],
  },

  [TOOL_KEYS.RENDER_CHART]: {
    icon: "📈",
    summaryFields: [],
    skipFields: ["option"],
  },
};

export const getToolIcon = (toolName: string): string => {
  return toolRenderers[toolName]?.icon || "🔧";
};

export const getToolLabel = (toolName: string): string => {
  return toolRenderers[toolName]?.label || getToolDisplayName(toolName);
};

const truncateValue = (value: unknown, maxLength = 300): string => {
  if (value === null || value === undefined) {
    return "";
  }
  const str = typeof value === "object" ? JSON.stringify(value) : String(value);
  return str.length > maxLength ? str.slice(0, maxLength) + "…" : str;
};

/**
 * LangChain sometimes wraps structured tool inputs as { input: '{"field":"value"}' }.
 * Unwrap this one level so field lookups work correctly.
 */
const unwrapInput = (
  input: Record<string, unknown>,
): Record<string, unknown> => {
  const keys = Object.keys(input);
  if (
    keys.length === 1 &&
    keys[0] === "input" &&
    typeof input["input"] === "string"
  ) {
    try {
      const parsed = JSON.parse(input["input"] as string);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {}
  }
  return input;
};

// at most this many items of a list, then "+N"
const MAX_LISTED_ITEMS = 4;

const formatList = (items: string[]): string => {
  const listed = items.slice(0, MAX_LISTED_ITEMS).join(", ");
  const rest = items.length - MAX_LISTED_ITEMS;
  if (rest > 0) {
    return `${listed} +${rest}`;
  }
  return listed;
};

const formatFieldValue = (field: string, value: unknown): string => {
  // get_processor: the types; search_processors: the queries
  if (field === "types" && Array.isArray(value)) {
    return formatList(value.map((item) => String(item)));
  }
  if (field === "searches" && Array.isArray(value)) {
    return formatList(
      value.map((item: any) => String(item?.query || "")).filter(Boolean),
    );
  }

  // For url arrays (web_extract urls field), show domain + path of first URL
  if (field === "urls" && Array.isArray(value)) {
    const firstUrl = value[0];
    if (typeof firstUrl === "string") {
      try {
        const parsed = new URL(firstUrl);
        const path = parsed.pathname.replace(/\/$/, "");
        const label = path ? `${parsed.hostname}${path}` : parsed.hostname;
        return label.replace(/^www\./, "");
      } catch {}
    }
  }
  if (typeof value === "string") {
    return truncateValue(stripContext(value), 1000);
  }
  return truncateValue(value, 1000);
};

// Returns up to 4 key/value pairs from the input for summary display in the card header
export const getSummaryPairs = (
  toolName: string,
  rawInput: Record<string, unknown>,
): Array<{ key: string; value: string }> => {
  const input = unwrapInput(rawInput);
  const config = toolRenderers[toolName];
  const priorityFields = config?.summaryFields || [];
  const pairs: Array<{ key: string; value: string }> = [];

  // Priority fields first
  for (const field of priorityFields) {
    if (field in input && pairs.length < 4) {
      const rawVal = input[field];
      if (typeof rawVal === "number" && rawVal === 0) {
        continue;
      }
      const value = formatFieldValue(field, rawVal);
      if (value) {
        pairs.push({ key: field, value });
      }
    }
  }

  // Fill remaining from other fields (skip large/internal ones)
  const skipKeys = new Set([
    ...priorityFields,
    ...(config?.skipFields || []),
    "context",
    "metadata",
    "sessionId",
    "offset",
    "limit",
    "start",
    "end",
    "input", // always skip the LangChain wrapper key
    ...(CODE_TOOL_NAMES.has(toolName) ? ["code"] : []),
  ]);
  for (const [key, value] of Object.entries(input)) {
    if (pairs.length >= 4) {
      break;
    }
    if (skipKeys.has(key)) {
      continue;
    }
    if (typeof value === "boolean" || typeof value === "number") {
      continue;
    }
    const str = truncateValue(value, 3000);
    if (str) {
      pairs.push({ key, value: str });
    }
  }

  return pairs;
};

export const SEARCH_TOOL_NAMES = new Set<string>([
  TOOL_KEYS.WEB_SEARCH_TAVILY,
  TOOL_KEYS.WEB_SEARCH_EXA,
  TOOL_KEYS.WEB_EXTRACT_TAVILY,
  TOOL_KEYS.FIND_SIMILAR_EXA,
]);

// Internal LangChain auxiliary tools that duplicate visible tool calls — hide from UI
export const HIDDEN_TOOL_NAMES = new Set<string>([
  "ExaSearchResults",
  "TavilySearchResults",
]);

export type WebSearchResultItem = { title: string; url: string };

export const parseWebSearchResultItems = (
  toolName: string,
  result?: string,
  input?: Record<string, unknown>,
): WebSearchResultItem[] => {
  if (!SEARCH_TOOL_NAMES.has(toolName as any)) {
    return [];
  }

  if (result) {
    try {
      const parsed = JSON.parse(result);
      // Tavily format: { results: [{ title, url }] }
      if (parsed?.results && Array.isArray(parsed.results)) {
        const items = parsed.results
          .filter((item: any) => item?.url)
          .slice(0, 6)
          .map((item: any) => ({
            title: item.title || extractDomain(item.url),
            url: item.url,
          }));
        if (items.length > 0) {
          return items;
        }
      }
      // Exa format: bare array [{ url, title, ... }]
      if (Array.isArray(parsed)) {
        const items = parsed
          .filter((item: any) => item?.url)
          .slice(0, 6)
          .map((item: any) => ({
            title: item.title || extractDomain(item.url),
            url: item.url,
          }));
        if (items.length > 0) {
          return items;
        }
      }
    } catch {}
  }

  // web_extract returns plain text — fall back to the input URLs so they render as clickable items
  if (toolName === TOOL_KEYS.WEB_EXTRACT_TAVILY && input) {
    const unwrapped = unwrapInput(input);
    const raw = unwrapped.urls ?? (unwrapped.url ? [unwrapped.url] : []);
    const urlArray = (Array.isArray(raw) ? raw : [raw]) as string[];
    return urlArray
      .filter((url) => typeof url === "string" && url)
      .slice(0, 6)
      .map((url) => {
        try {
          const parsed = new URL(url);
          const path = parsed.pathname.replace(/\/$/, "");
          const title = path
            ? `${parsed.hostname.replace(/^www\./, "")}${path}`
            : parsed.hostname.replace(/^www\./, "");
          return { title, url };
        } catch {
          return { title: url, url };
        }
      });
  }

  return [];
};

/**
 * Shows results with the same title and site only once.
 * The one that the agent read is kept, so its "read" mark is not lost.
 */
export const getUniqueResultItems = (
  items: WebSearchResultItem[],
  extractWebStateMap?: Map<string, ToolCallStateStatus>,
): WebSearchResultItem[] => {
  const uniqueItems = new Map<string, WebSearchResultItem>();
  items.forEach((item) => {
    const key = `${item.title.trim().toLowerCase()}|${extractDomain(item.url)}`;
    const isRead = extractWebStateMap?.has(normalizeUrl(item.url));
    if (!uniqueItems.has(key) || isRead) {
      uniqueItems.set(key, item);
    }
  });
  return Array.from(uniqueItems.values());
};

const CODE_TOOL_NAMES = new Set<string>([
  TOOL_KEYS.WRITE_JAVASCRIPT,
  TOOL_KEYS.EXECUTE_JAVASCRIPT,
]);

export const getCodeContent = (
  toolName: string,
  input: Record<string, unknown>,
  result?: string,
): string | null => {
  if (!CODE_TOOL_NAMES.has(toolName)) {
    return null;
  }
  // For execute tools, prefer executedCode from result (actual code that ran)
  if (toolName === TOOL_KEYS.EXECUTE_JAVASCRIPT && result) {
    try {
      const parsed = JSON.parse(result);
      if (parsed?.executedCode && typeof parsed.executedCode === "string") {
        return parsed.executedCode;
      }
    } catch {}
  }

  // For write tools, read from input
  let raw = input?.input ?? input?.code ?? null;
  if (typeof raw !== "string") {
    return null;
  }
  // LangChain may double-wrap: { input: '{"input":"<code>"}' }
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.input === "string") {
      raw = parsed.input;
    }
  } catch {}
  return typeof raw === "string" && raw ? raw : null;
};

export const looksLikeMarkdown = (text: string): boolean => {
  return /(?:^|\n)#{1,6}\s|\*\*[^*]+\*\*|(?:^|\n)\s*[-*]\s|\[.+\]\(.+\)|(?:^|\n)\s*\|.+\|/.test(
    text,
  );
};

export const normalizeUrl = (url: string): string => {
  try {
    const parsed = new URL(url);
    return (parsed.origin + parsed.pathname)
      .replace(/\/$/, "")
      .toLowerCase()
      .replace(/^(https?:\/\/)www\./, "$1");
  } catch {
    return url
      .replace(/\/$/, "")
      .toLowerCase()
      .replace(/^(https?:\/\/)www\./, "$1");
  }
};

export const extractDomain = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export const getFaviconUrl = (url: string): string => {
  const domain = extractDomain(url);
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
};

export type TodoItem = {
  content: string;
  status: TodoItemStatus;
  type?: string;
};

const TODO_ITEM_STATUS_SET = new Set<string>(Object.values(TodoItemStatus));

export const normalizeTodoItemStatus = (raw: unknown): TodoItemStatus => {
  if (typeof raw === "string" && TODO_ITEM_STATUS_SET.has(raw)) {
    return raw as TodoItemStatus;
  }
  return TodoItemStatus.PENDING;
};

export const parseTodos = (
  input: Record<string, unknown>,
): TodoItem[] | null => {
  const unwrapped = unwrapInput(input);
  const todos = unwrapped?.todos;
  if (!Array.isArray(todos) || todos.length === 0) {
    return null;
  }
  return todos
    .filter((item: any) => typeof item?.content === "string" && item.content)
    .map((item: any) => ({
      content: item.content as string,
      status: normalizeTodoItemStatus(item.status),
      type: item.type as string | undefined,
    }));
};

export const tryParseChart = (
  result?: string,
): { option: Record<string, unknown>; height?: number } | null => {
  if (!result) {
    return null;
  }
  try {
    const parsed = JSON.parse(result);
    if (parsed?.__type === "chart" && parsed.option) {
      return parsed as { option: Record<string, unknown>; height?: number };
    }
  } catch {}
  return null;
};

export const formatDuration = (ms: number): string => {
  if (!Number.isFinite(ms) || ms < 0) {
    return "";
  }
  const totalSeconds = ms / 1000;
  if (totalSeconds < 60) {
    if (totalSeconds < 10) {
      const rounded = totalSeconds.toFixed(1);
      return rounded === "0.0" ? "0s" : `${rounded}s`;
    }
    return `${Math.round(totalSeconds)}s`;
  }
  const roundedTotalSeconds = Math.round(totalSeconds);
  const minutes = Math.floor(roundedTotalSeconds / 60);
  const seconds = roundedTotalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
};

export const getGroupDurationMs = (
  toolCalls: ToolCallState[],
): number | null => {
  const startedTimes = toolCalls
    .map((toolCall) => toolCall.startedAt)
    .filter((value): value is number => typeof value === "number");
  const endedTimes = toolCalls
    .map((toolCall) => toolCall.endedAt)
    .filter((value): value is number => typeof value === "number");
  if (!startedTimes.length || !endedTimes.length) {
    return null;
  }
  return Math.max(...endedTimes) - Math.min(...startedTimes);
};

// includeDuration false: the caller shows the time itself (the tool group's
// animated timer)
export const getGroupSummary = (
  toolCalls: ToolCallState[],
  includeDuration = true,
): string => {
  const anyRunning = toolCalls.some(
    (toolCall) => toolCall.state === ToolCallStateStatus.RUNNING,
  );

  if (anyRunning) {
    const runningTool = toolCalls.find(
      (toolCall) => toolCall.state === ToolCallStateStatus.RUNNING,
    );
    return runningTool ? `${getToolLabel(runningTool.toolName)}` : "Working";
  }

  const groupDurationMs = includeDuration
    ? getGroupDurationMs(toolCalls)
    : null;
  const durationSuffix = groupDurationMs
    ? ` · ${formatDuration(groupDurationMs)}`
    : "";

  const searchCount = toolCalls.filter((toolCall) =>
    SEARCH_TOOL_NAMES.has(toolCall.toolName as any),
  ).length;

  if (searchCount > 0) {
    const firstSearchTool = toolCalls.find((toolCall) =>
      SEARCH_TOOL_NAMES.has(toolCall.toolName as any),
    );
    const query = firstSearchTool
      ? getSummaryPairs(firstSearchTool.toolName, firstSearchTool.input)[0]
          ?.value || ""
      : "";
    const truncated = query.length > 60 ? query.slice(0, 60) + "…" : query;
    return truncated
      ? `Searched · ${truncated}${durationSuffix}`
      : `Searched${durationSuffix}`;
  }
  return `Used ${toolCalls.length} tool${toolCalls.length !== 1 ? "s" : ""}${durationSuffix}`;
};

export const getProcessorTypes = (toolCall: ToolCallState): string[] => {
  const { types } = unwrapInput(toolCall.input);
  if (toolCall.toolName !== TOOL_KEYS.GET_PROCESSOR || !Array.isArray(types)) {
    return [];
  }
  return types.map((type) => String(type));
};
