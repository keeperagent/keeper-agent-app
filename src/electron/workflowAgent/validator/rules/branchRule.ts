// ERROR_BRANCH: error edges work the way the runner uses them.
import { WORKFLOW_TYPE } from "@/electron/constant";
import { EdgeKind } from "../../graph/editorData";
import { OnErrorAction } from "../../graph/schema";
import { listLoopBackEdges } from "../graphUtils";
import {
  createError,
  createWarning,
  type GraphRule,
  type RuleFinding,
} from "../types";
import { ValidationRule } from "../validationRule";

export const branchRule: GraphRule = {
  id: ValidationRule.ERROR_BRANCH,
  run: (graph) => {
    const findings: RuleFinding[] = [];
    const loopBackEdges = listLoopBackEdges(graph);
    graph.nodes.forEach(({ ref, type, name, onError }) => {
      const hasErrorEdge = graph.edges.some(
        (edge) => edge.from === ref && edge.branch === EdgeKind.ERROR,
      );
      if (hasErrorEdge && onError && onError !== OnErrorAction.CONTINUE) {
        findings.push(
          createError(
            ref,
            `${ref} has an error edge and onError "${onError}"`,
            "With an error edge the run always continues there: remove onError or the error edge.",
          ),
        );
      }
      if (hasErrorEdge && type === WORKFLOW_TYPE.CHECK_ELEMENT_EXIST) {
        findings.push(
          createError(
            ref,
            `${ref} (CHECK_ELEMENT_EXIST) never fails, so its error edge never runs`,
            "Branch on its TRUE/FALSE variable with a CHECK_CONDITION node after it.",
          ),
        );
      }
      if (!hasErrorEdge && type === WORKFLOW_TYPE.CHECK_CONDITION) {
        // shown to the user on the proposal card
        findings.push(
          createWarning(
            ref,
            `"${name}": when this is false, the run ends here`,
            "Add an error edge if something should happen when the condition is false.",
          ),
        );
      }
      if (
        type === WORKFLOW_TYPE.LOOP &&
        !loopBackEdges.some((edge) => edge.from === ref)
      ) {
        findings.push(
          createError(
            ref,
            `${ref} (LOOP) repeats nothing: its success edge does not lead back to it`,
            "Connect its success edge to the first repeated step, and its error edge to the step after the loop.",
          ),
        );
      }
    });
    return findings;
  },
};
