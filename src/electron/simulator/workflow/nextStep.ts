// Decides what a profile does after a node. Pure: no database, no browser, no log
import { ProfileOutcome } from "@/electron/type";
import { NODE_TYPE } from "@/electron/constant";
import { NODE_ACTION } from "@/electron/simulator/constant";
import { EdgeConditionType, IEdge, INode } from "./common";
import { NodeOutcome, NodeResult } from "./nodeResult";

export { ProfileOutcome };

export enum StepType {
  RUN_NODE = "RUN_NODE",
  RERUN_PROFILE = "RERUN_PROFILE",
  PAUSE = "PAUSE",
  END = "END",
}

export type NextStep = {
  type: StepType;
  nodeId?: string; // only for RUN_NODE: the node to run
  edgeId?: string; // only for RUN_NODE: the edge that leads to it
  profileOutcome?: ProfileOutcome; // only for END: how the profile ended
};

export const createEndStep = (profileOutcome: ProfileOutcome): NextStep => ({
  type: StepType.END,
  profileOutcome,
});

const findNextEdge = (
  edges: IEdge[],
  nodeId: string,
  outcome: NodeOutcome,
): IEdge | undefined => {
  const outgoingEdges = edges.filter((edge) => edge.source === nodeId);
  const hasTypedEdges = outgoingEdges.some((edge) => edge.conditionType);
  if (!hasTypedEdges) {
    // an edge without a type leads to the next node, but it cannot mean "all rounds done"
    return outcome === NodeOutcome.LOOP_DONE ? undefined : outgoingEdges[0];
  }

  const conditionType =
    outcome === NodeOutcome.SUCCESS
      ? EdgeConditionType.ON_SUCCESS
      : EdgeConditionType.ON_ERROR;
  return outgoingEdges.find((edge) => edge.conditionType === conditionType);
};

// no next node means the profile ends, never that it starts again
const followEdge = (
  edges: IEdge[],
  nodeId: string,
  outcome: NodeOutcome,
): NextStep => {
  const edge = findNextEdge(edges, nodeId, outcome);
  if (!edge?.target) {
    return createEndStep(
      outcome === NodeOutcome.FAILED
        ? ProfileOutcome.FAILED
        : ProfileOutcome.SUCCESS,
    );
  }

  return { type: StepType.RUN_NODE, nodeId: edge.target, edgeId: edge.id };
};

export const getFirstStep = (nodes: INode[], edges: IEdge[]): NextStep => {
  const startNode = nodes.find((node) => node.type === NODE_TYPE.START_NODE);
  const firstEdge = edges.find((edge) => edge.source === startNode?.id);
  if (!startNode || !firstEdge?.target) {
    return createEndStep(ProfileOutcome.FAILED);
  }

  return {
    type: StepType.RUN_NODE,
    nodeId: firstEdge.target,
    edgeId: firstEdge.id,
  };
};

export const getNextStep = (
  nodes: INode[],
  edges: IEdge[],
  currentNodeId: string,
  result: NodeResult,
): NextStep => {
  const { outcome } = result;
  const config = nodes.find((node) => node.id === currentNodeId)?.data?.config;

  if (outcome === NodeOutcome.PROFILE_SKIPPED) {
    return createEndStep(ProfileOutcome.SKIPPED);
  }
  if (outcome === NodeOutcome.LOOP_DONE) {
    return followEdge(edges, currentNodeId, outcome);
  }
  if (outcome === NodeOutcome.SUCCESS) {
    if (config?.onSuccess === NODE_ACTION.TERMINATE_THREAD_AND_MARK_DONE) {
      return createEndStep(ProfileOutcome.SUCCESS);
    }
    return followEdge(edges, currentNodeId, outcome);
  }

  // FAILED and CONDITION_FALSE follow the node's "on error" setting
  const isFailed = outcome === NodeOutcome.FAILED;
  if (config?.onError === NODE_ACTION.RERUN_THREAD) {
    return { type: StepType.RERUN_PROFILE };
  }
  if (config?.onError === NODE_ACTION.TERMINATE_THREAD_AND_MARK_DONE) {
    return createEndStep(
      isFailed ? ProfileOutcome.FAILED : ProfileOutcome.SUCCESS,
    );
  }
  // a false condition is a normal result, so there is nothing for the user to look at
  if (config?.onError === NODE_ACTION.PAUSE_THREAD && isFailed) {
    return { type: StepType.PAUSE };
  }

  return followEdge(edges, currentNodeId, outcome);
};
