// VARIABLES: every {{VARIABLE}} a node reads is set before it, on every path:
// by an earlier node, by the workflow's own variables, or by the run (wallet, profile).
import _ from "lodash";
import { listOutputVariableNames } from "../../catalog/outputVariables";
import { getCatalogEntry } from "../../catalog/registry";
import type { WorkflowNode } from "../../graph/schema";
import {
  computeGuaranteedFacts,
  findVariableReferences,
  getFieldValue,
  getFlowNodes,
  hasGuaranteedFact,
} from "../graphUtils";
import { createError, type GraphRule, type RuleFinding } from "../types";
import { ValidationRule } from "../validationRule";

const getOutputVariables = (node: WorkflowNode): string[] => {
  const entry = getCatalogEntry(node.type);
  if (!entry) {
    return [];
  }
  return listOutputVariableNames(entry, (path) => getFieldValue(node, path));
};

export const varsRule: GraphRule = {
  id: ValidationRule.VARIABLES,
  run: (graph, context) => {
    const findings: RuleFinding[] = [];
    const flowNodes = getFlowNodes(graph);
    const initialVariables = [
      ...context.availableVariables,
      ...graph.variables.map((variable) => variable.name),
    ];
    const variablesByRef = computeGuaranteedFacts(
      graph,
      initialVariables,
      getOutputVariables,
    );

    flowNodes.forEach((node) => {
      const usedVariables = _.uniq(
        findVariableReferences([node.fields, node.skipWhen, node.intent]),
      );
      usedVariables.forEach((variableName) => {
        if (
          hasGuaranteedFact(variablesByRef.get(node.ref), variableName, node)
        ) {
          return;
        }
        const producerRefs = flowNodes
          .filter((flowNode) =>
            getOutputVariables(flowNode).includes(variableName),
          )
          .map((flowNode) => flowNode.ref);
        let fixHint = `Declare {{${variableName}}} in variables, or add a node that sets it before ${node.ref}.`;
        if (producerRefs.length > 0) {
          fixHint = `{{${variableName}}} is set by ${producerRefs.join(", ")}, which does not succeed before ${node.ref} on every path (or may be skipped): move it earlier or connect differently.`;
        }
        findings.push(
          createError(
            node.ref,
            `${node.ref} reads {{${variableName}}}, which is not defined before it on every path`,
            fixHint,
          ),
        );
      });
    });

    return findings;
  },
};
