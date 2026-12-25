import { ValidationRule } from "../validationRule";
import { createError, type GraphRule, type RuleFinding } from "../types";
import {
  findEndlessCycle,
  getFlowNodes,
  getReachableRefs,
  getRootRefs,
} from "../graphUtils";

export const edgesRule: GraphRule = {
  id: ValidationRule.CONNECTIONS,
  run: (graph) => {
    const findings: RuleFinding[] = [];
    const seenBranches = new Set<string>();
    graph.edges.forEach((edge) => {
      const key = `${edge.from}:${edge.branch}`;
      if (seenBranches.has(key)) {
        findings.push(
          createError(
            edge.from,
            `${edge.from} has two ${edge.branch} edges`,
            "Each branch holds one edge: chain the steps instead of fanning out.",
          ),
        );
      }
      seenBranches.add(key);
    });

    const cycle = findEndlessCycle(graph);
    if (cycle) {
      findings.push(
        createError(
          cycle[0],
          `cycle ${cycle.join(" → ")}`,
          "To repeat steps, add a LOOP node after the last one: its success edge goes back to the first repeated step, its error edge to what follows.",
        ),
      );
      return findings;
    }

    const rootRefs = getRootRefs(graph);
    if (rootRefs.length !== 1) {
      findings.push(
        createError(
          undefined,
          `the flow needs exactly one first node; found ${rootRefs.length}: ${rootRefs.join(", ") || "none"}`,
          "Connect every node so only the first step has no incoming edge.",
        ),
      );
      return findings;
    }
    const reachable = getReachableRefs(graph, rootRefs);
    getFlowNodes(graph)
      .filter((node) => !reachable.has(node.ref))
      .forEach((node) => {
        findings.push(
          createError(
            node.ref,
            `${node.ref} is not reachable from ${rootRefs[0]}`,
            "Connect it after the step it follows.",
          ),
        );
      });
    return findings;
  },
};
