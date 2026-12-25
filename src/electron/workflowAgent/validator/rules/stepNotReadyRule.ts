// STEP_NOT_READY (warning): nodes that compile to status INVALID
import { ValidationRule } from "../validationRule";
import { getCatalogEntry } from "../../catalog/registry";
import { buildNodeConfig } from "../../graph/nodeConfig";
import { createWarning, type GraphRule, type RuleFinding } from "../types";
import { getFlowNodes } from "../graphUtils";

export const stepNotReadyRule: GraphRule = {
  id: ValidationRule.STEP_NOT_READY,
  run: async (graph, context) => {
    const findings: RuleFinding[] = [];
    for (const node of getFlowNodes(graph)) {
      const entry = getCatalogEntry(node.type);
      if (!entry) {
        continue;
      }
      const result = await buildNodeConfig({ ...node, entry }, context);
      const reasons = [
        ...result.needsInput.map((fieldPath) => `needs ${fieldPath}`),
        ...result.setupIssues,
      ];
      if (reasons.length > 0) {
        findings.push(
          createWarning(
            node.ref,
            `${node.ref} (${node.name}) will be disabled, so every run stops there: ${reasons.join("; ")}`,
            "Fill what you can from the context; list the rest for the user.",
          ),
        );
      }
    }
    return findings;
  },
};
