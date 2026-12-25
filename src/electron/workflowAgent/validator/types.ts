import { ValidationRule } from "@/electron/workflowAgent/validator/validationRule";
import type { NodeConfigContext } from "../graph/nodeConfig";
import type { WorkflowGraph } from "../graph/schema";

// ERROR: the agent must fix it. WARNING: the workflow can still be proposed.
export enum RuleSeverity {
  ERROR = "ERROR",
  WARNING = "WARNING",
}

export type Finding = {
  ruleId: ValidationRule;
  severity: RuleSeverity;
  message: string;
  fixHint?: string; // what the agent should change, in one sentence
  nodeRef?: string;
};

// what a rule returns: validateGraph adds the ruleId
export type RuleFinding = Omit<Finding, "ruleId">;

export const createError = (
  nodeRef: string | undefined,
  message: string,
  fixHint: string,
): RuleFinding => ({
  severity: RuleSeverity.ERROR,
  nodeRef,
  message,
  fixHint,
});

export const createWarning = (
  nodeRef: string | undefined,
  message: string,
  fixHint?: string,
): RuleFinding => ({
  severity: RuleSeverity.WARNING,
  nodeRef,
  message,
  fixHint,
});

export type ValidationContext = NodeConfigContext & {
  // variables a run has before the first node: wallet, campaign/resource
  // columns, profile, workflow variables (list_available_variables)
  availableVariables: string[];
  // RPC groups the user has (list_node_endpoint_groups)
  nodeEndpointGroups: { id: number; chain: string }[];
};

export type ValidationResult = {
  ok: boolean; // no errors (warnings allowed)
  errors: Finding[];
  warnings: Finding[];
  graph: WorkflowGraph | null; // the parsed graph
};

export type GraphRule = {
  id: ValidationRule;
  run: (
    graph: WorkflowGraph,
    context: ValidationContext,
  ) => RuleFinding[] | Promise<RuleFinding[]>;
};
