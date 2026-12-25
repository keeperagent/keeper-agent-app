// Checks what the agent wrote: first its shape (graph/schema.ts), then every rule.
import _ from "lodash";
import { workflowGraphSchema, type WorkflowGraph } from "../graph/schema";
import {
  createError,
  RuleSeverity,
  type Finding,
  type GraphRule,
  type ValidationContext,
  type ValidationResult,
} from "./types";
import { ValidationRule } from "./validationRule";
import { edgesRule } from "./rules/edgesRule";
import { branchRule } from "./rules/branchRule";
import { varsRule } from "./rules/varsRule";
import { chainRule } from "./rules/chainRule";
import { pageRule, popupOrderRule, walletReadyRule } from "./rules/orderRules";
import { secretsRule } from "./rules/secretsRule";
import { untestedRule } from "./rules/untestedRule";
import { riskRule } from "./rules/riskRule";
import { stepNotReadyRule } from "./rules/stepNotReadyRule";

// rules that need a flow with one first node and no cycle except LOOP rounds
const PATH_RULES: GraphRule[] = [
  varsRule,
  chainRule,
  walletReadyRule,
  popupOrderRule,
  pageRule,
];

const STRUCTURE_FREE_RULES: GraphRule[] = [
  branchRule,
  secretsRule,
  untestedRule,
  riskRule,
  stepNotReadyRule,
];

export const toValidationResult = (
  findings: Finding[],
  graph: ValidationResult["graph"],
): ValidationResult => {
  const errors = findings.filter(
    (finding) => finding.severity === RuleSeverity.ERROR,
  );

  return {
    ok: errors.length === 0,
    errors,
    warnings: findings.filter(
      (finding) => finding.severity === RuleSeverity.WARNING,
    ),
    graph,
  };
};

const runRule = async (
  rule: GraphRule,
  graph: WorkflowGraph,
  context: ValidationContext,
): Promise<Finding[]> => {
  const findings = await rule.run(graph, context);
  return findings.map((finding) => ({ ...finding, ruleId: rule.id }));
};

export const runGraphRules = async (
  graph: WorkflowGraph,
  context: ValidationContext,
): Promise<Finding[]> => {
  const findings = await runRule(edgesRule, graph, context);
  const hasWrongEdges = findings.length > 0;
  const rules = hasWrongEdges
    ? STRUCTURE_FREE_RULES
    : [...PATH_RULES, ...STRUCTURE_FREE_RULES];
  for (const rule of rules) {
    const ruleFindings = await runRule(rule, graph, context);
    findings.push(...ruleFindings);
  }
  return findings;
};

export const validateGraph = async (
  input: unknown,
  context: ValidationContext,
): Promise<ValidationResult> => {
  const parsed = workflowGraphSchema.safeParse(input);
  if (!parsed.success) {
    // "nodes.0.name: Required"
    const findings = parsed.error.issues.map(({ path, message }) => ({
      ...createError(
        undefined,
        _.compact([path.join("."), message]).join(": "),
        "Use only the types and fields get_processor returned, with values of the listed type.",
      ),
      ruleId: ValidationRule.SCHEMA,
    }));
    return toValidationResult(findings, null);
  }
  const findings = await runGraphRules(parsed.data, context);
  return toValidationResult(findings, parsed.data);
};
