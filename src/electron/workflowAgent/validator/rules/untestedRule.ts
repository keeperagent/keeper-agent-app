import { ValidationRule } from "../validationRule";
import { UNTESTED_INTENT_PREFIX } from "../../browser/recordedNode";
import { createWarning, type GraphRule } from "../types";

export const untestedRule: GraphRule = {
  id: ValidationRule.UNTESTED_STEP,
  run: (graph) =>
    graph.nodes
      .filter((node) => (node.intent || "").startsWith(UNTESTED_INTENT_PREFIX))
      .map((node) =>
        createWarning(
          node.ref,
          `${node.ref} (${node.name}) was not tested while recording (the button needed funds): check it on a run with funds`,
        ),
      ),
};
