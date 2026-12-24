// Recorded browser actions → WorkflowGraph nodes
import _ from "lodash";
import { COMPARISION_EXPRESSION, WORKFLOW_TYPE } from "@/electron/constant";
import type { WorkflowNode, SkipCondition } from "../graph/schema";
import { describeSkipCondition } from "../validator/rules/skipRule";

export enum RecordedActionKind {
  GOTO = "GOTO",
  CLICK = "CLICK",
  TYPE = "TYPE",
  CHECK = "CHECK",
  SELECT_TAB = "SELECT_TAB",
  WALLET = "WALLET",
}

export type RecordedAction =
  | { kind: RecordedActionKind.GOTO; url: string }
  | {
      kind: RecordedActionKind.CLICK;
      selector: string;
      label: string;
      // the button was disabled (e.g. "Insufficient SOL" with an empty test
      // wallet): recorded without clicking, so the node is marked to check
      disabledText?: string;
    }
  | {
      kind: RecordedActionKind.TYPE;
      selector: string;
      label: string;
      value: string;
      variable?: string;
    }
  | {
      kind: RecordedActionKind.CHECK;
      selector: string;
      label: string;
      variable: string;
    }
  | { kind: RecordedActionKind.SELECT_TAB; tabIndex: number }
  // a wallet popup seen while exploring → the fixed wallet node for it
  // (never an LLM click inside the popup)
  | {
      kind: RecordedActionKind.WALLET;
      nodeType: string;
      label: string;
      // sign/approve/confirm: rejected while exploring, runs for real later
      wasRejected: boolean;
    };

// starts the intent of a click recorded without clicking (no funds)
export const UNTESTED_INTENT_PREFIX = "Not tested while recording";

const shortLabel = (label: string): string =>
  _.truncate(label.replace(/\s+/g, " ").trim(), { length: 40, omission: "…" });

const nameOf = (verb: string, label: string): string =>
  `${verb} ${shortLabel(label)}`.trim();

const hostOf = (url: string): string => {
  try {
    return new URL(url).host || url;
  } catch {
    return url;
  }
};

export const skipWhenNot = (variable: string): SkipCondition => {
  const condition = {
    left: `{{${variable}}}`,
    operator: COMPARISION_EXPRESSION.EQUAL,
    right: "FALSE",
    plain: "",
  };
  return { ...condition, plain: describeSkipCondition(condition) };
};

export const toRecordedNode = (
  action: RecordedAction,
  ref: string,
  section: string,
): WorkflowNode => {
  const base = { ref, section };
  if (action.kind === RecordedActionKind.GOTO) {
    return {
      ...base,
      type: WORKFLOW_TYPE.OPEN_URL,
      name: nameOf("Open", hostOf(action.url)),
      fields: { url: action.url },
    };
  }
  if (action.kind === RecordedActionKind.WALLET) {
    return {
      ...base,
      type: action.nodeType as WORKFLOW_TYPE,
      name: shortLabel(action.label),
      fields: {},
      intent: action.wasRejected
        ? "Wallet popup seen while recording; it was not signed then and runs for real in the workflow."
        : "Wallet popup accepted while recording.",
    };
  }
  if (action.kind === RecordedActionKind.SELECT_TAB) {
    return {
      ...base,
      type: WORKFLOW_TYPE.SELECT_TAB,
      name: `Switch to tab ${action.tabIndex}`,
      fields: { selectedTab: action.tabIndex },
    };
  }
  if (action.kind === RecordedActionKind.CLICK) {
    const node: WorkflowNode = {
      ...base,
      type: WORKFLOW_TYPE.CLICK,
      name: nameOf("Click", action.label),
      fields: { cssSelector: action.selector },
    };
    // nothing is missing here, the click just wasn't tested, so only add a note.
    // needsInput would disable the node, and every run would stop there
    if (action.disabledText) {
      node.intent = `${UNTESTED_INTENT_PREFIX}: the button was disabled ("${shortLabel(action.disabledText)}"), usually because the test wallet has no funds. Check this step on a run with funds.`;
    }
    return node;
  }
  if (action.kind === RecordedActionKind.TYPE) {
    // a value from the prompt is stored as its variable, the real value only
    // existed in the exploration browser
    const content = action.variable ? `{{${action.variable}}}` : action.value;
    // the variable says more than the input's label, which is often just "0.0"
    const label = action.variable ? _.lowerCase(action.variable) : action.label;
    return {
      ...base,
      type: WORKFLOW_TYPE.TYPE_TEXT,
      name: nameOf("Type", label),
      fields: {
        cssSelector: action.selector,
        content,
        shouldClearInput: true,
      },
    };
  }

  return {
    ...base,
    type: WORKFLOW_TYPE.CHECK_ELEMENT_EXIST,
    name: nameOf("Check", action.label),
    fields: { cssSelector: action.selector, variable: action.variable },
  };
};
