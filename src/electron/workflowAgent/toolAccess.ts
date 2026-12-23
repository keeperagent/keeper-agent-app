import { TOOL_KEYS } from "@/electron/constant";
import {
  MAX_TOOL_CALLS,
  type WorkflowBuildState,
} from "./buildSteps/buildState";

export const BUILDER_TOOLS = {
  ASK_USER: "ask_user",
  SUBMIT_PLAN: "submit_plan",
  VALIDATE_GRAPH: "validate_graph",
  VALIDATE_PATCH: "validate_patch",
  PROPOSE_GRAPH: "propose_graph",
  PROPOSE_PATCH: "propose_patch",
  READ_FILE: "read_file", // built into deepagents, only used to read skills in /skills/
  BROWSER_SESSION_START: "browser_session_start",
  BROWSER_OBSERVE: "browser_observe",
  BROWSER_ACT: "browser_act",
  BROWSER_GOTO: "browser_goto",
  BROWSER_PICK_ELEMENT: "browser_pick_element",
  BROWSER_WALLET_POPUP: "browser_wallet_popup",
  BROWSER_SESSION_END: "browser_session_end",
};

// usable only while the agent's browser is open (browser_session_start to browser_session_end)
export const BROWSER_SESSION_TOOLS = new Set<string>([
  BUILDER_TOOLS.BROWSER_OBSERVE,
  BUILDER_TOOLS.BROWSER_ACT,
  BUILDER_TOOLS.BROWSER_GOTO,
  BUILDER_TOOLS.BROWSER_PICK_ELEMENT,
  BUILDER_TOOLS.BROWSER_WALLET_POPUP,
  BUILDER_TOOLS.BROWSER_SESSION_END,
]);

export const READ_TOOL_NAMES = new Set<string>([
  TOOL_KEYS.GET_EDITOR_CONTEXT,
  TOOL_KEYS.GET_CURRENT_WORKFLOW,
  TOOL_KEYS.LIST_REFERENCE_WORKFLOWS,
  TOOL_KEYS.GET_REFERENCE_WORKFLOW,
  TOOL_KEYS.LIST_WALLET_EXTENSIONS,
  TOOL_KEYS.LIST_AVAILABLE_VARIABLES,
  TOOL_KEYS.LIST_NODE_ENDPOINT_GROUPS,
  BUILDER_TOOLS.READ_FILE,
]);

const CATALOG_TOOL_NAMES = [
  TOOL_KEYS.SEARCH_PROCESSORS,
  TOOL_KEYS.GET_PROCESSOR,
];

// deepagents built-ins
export const NEVER_ALLOWED = new Set<string>([
  "task",
  "write_todos",
  "write_file",
  "edit_file",
  "glob",
  "grep",
  "ls",
  "execute",
]);

const SKILLS_PATH_PREFIX = "/skills/";

export const listAllowedTools = (state: WorkflowBuildState): Set<string> => {
  const allowed = new Set<string>();
  if (state.ended) {
    return allowed;
  }
  READ_TOOL_NAMES.forEach((name) => allowed.add(name));
  if (!state.contextLoaded) {
    return allowed;
  }

  // while the browser is open only read and browser tools; every other
  // mutating tool waits until browser_session_end
  if (state.browserSessionId) {
    BROWSER_SESSION_TOOLS.forEach((name) => allowed.add(name));
    return allowed;
  }
  CATALOG_TOOL_NAMES.forEach((name) => allowed.add(name));
  // questions come before the first plan
  if (!state.askedUser && state.planSubmissions === 0) {
    allowed.add(BUILDER_TOOLS.ASK_USER);
  }
  if (!state.planApproved) {
    allowed.add(BUILDER_TOOLS.SUBMIT_PLAN);
  }
  if (state.isCanvasEmpty) {
    if (state.planApproved) {
      allowed.add(BUILDER_TOOLS.VALIDATE_GRAPH);
      allowed.add(BUILDER_TOOLS.BROWSER_SESSION_START);
    }
    if (state.lastValidated?.ok && state.lastValidated.graph) {
      allowed.add(BUILDER_TOOLS.PROPOSE_GRAPH);
    }
  } else {
    allowed.add(BUILDER_TOOLS.VALIDATE_PATCH);
    allowed.add(BUILDER_TOOLS.BROWSER_SESSION_START);
    if (state.lastValidated?.ok && state.lastValidated.operations) {
      allowed.add(BUILDER_TOOLS.PROPOSE_PATCH);
    }
  }
  return allowed;
};

const explainBlocked = (
  state: WorkflowBuildState,
  toolName: string,
): string => {
  if (state.ended) {
    return "The turn is over. Reply to the user without calling tools.";
  }
  if (NEVER_ALLOWED.has(toolName)) {
    return `${toolName} is not available to the workflow builder.`;
  }
  if (!state.contextLoaded) {
    return "Call get_editor_context first.";
  }
  if (state.browserSessionId && !BROWSER_SESSION_TOOLS.has(toolName)) {
    return "A browser session is open: finish exploring and call browser_session_end first.";
  }
  if (BROWSER_SESSION_TOOLS.has(toolName)) {
    return "No browser session is open: call browser_session_start first.";
  }

  switch (toolName) {
    case BUILDER_TOOLS.ASK_USER:
      return state.askedUser
        ? "ask_user can be used once per turn."
        : "ask_user is only for clarifying before the plan.";

    case BUILDER_TOOLS.SUBMIT_PLAN:
      return "The plan is already approved: build and validate it.";

    case BUILDER_TOOLS.VALIDATE_GRAPH:
      return state.isCanvasEmpty
        ? "Call submit_plan and wait for the user's approval before validate_graph."
        : "The canvas already has steps: use validate_patch.";

    case BUILDER_TOOLS.VALIDATE_PATCH:
      return "The canvas is empty: use validate_graph.";

    case BUILDER_TOOLS.PROPOSE_GRAPH:
    case BUILDER_TOOLS.PROPOSE_PATCH:
      return "Validate first; propose only a result that passed validation.";

    case BUILDER_TOOLS.BROWSER_SESSION_START:
      return "Open the browser only after the plan is approved.";

    default:
      return `${toolName} is not available now.`;
  }
};

export const checkToolCall = (
  state: WorkflowBuildState,
  toolName: string,
  args: unknown,
): string | null => {
  if (NEVER_ALLOWED.has(toolName) || !listAllowedTools(state).has(toolName)) {
    return explainBlocked(state, toolName);
  }
  if (
    state.toolCalls >= MAX_TOOL_CALLS &&
    !BROWSER_SESSION_TOOLS.has(toolName)
  ) {
    return `Tool call limit (${MAX_TOOL_CALLS}) reached. Stop and tell the user what you have so far.`;
  }
  if (toolName === BUILDER_TOOLS.READ_FILE) {
    const filePath = String(
      (args as any)?.file_path || (args as any)?.path || "",
    );
    if (!filePath.startsWith(SKILLS_PATH_PREFIX) || filePath.includes("..")) {
      return "read_file is only for skills under /skills/.";
    }
  }
  return null;
};

export const recordToolCall = (
  state: WorkflowBuildState,
  toolName: string,
  isError: boolean,
): void => {
  if (!BROWSER_SESSION_TOOLS.has(toolName)) {
    state.toolCalls += 1;
  }
  if (toolName === TOOL_KEYS.GET_EDITOR_CONTEXT && !isError) {
    state.contextLoaded = true;
  }
};
