// Checks a workflow before it runs and finds mistakes in the graph
import { NODE_STATUS, NODE_TYPE, WORKFLOW_TYPE } from "@/electron/constant";
import { NODE_ACTION } from "@/electron/simulator/constant";
import { IEdge, INode } from "./common";
import { NodeOutcome } from "./nodeResult";
import { getFirstStep, getNextStep } from "./nextStep";

export enum WorkflowIssueType {
  NO_FIRST_NODE = "NO_FIRST_NODE",
  NODE_NOT_READY = "NODE_NOT_READY",
  SUCCESS_NOT_CONNECTED = "SUCCESS_NOT_CONNECTED",
  ERROR_NOT_CONNECTED = "ERROR_NOT_CONNECTED",
}

export type WorkflowIssue = {
  nodeId: string;
  type: WorkflowIssueType;
};

const ISSUE_TEXT: { [type in WorkflowIssueType]: string } = {
  [WorkflowIssueType.NO_FIRST_NODE]: "Start is not connected",
  [WorkflowIssueType.NODE_NOT_READY]: "is disabled or not configured",
  [WorkflowIssueType.SUCCESS_NOT_CONNECTED]:
    "has no connection for its success output",
  [WorkflowIssueType.ERROR_NOT_CONNECTED]:
    "has no connection for its error output",
};

export const isNodeReady = (node: INode): boolean => {
  const config = node.data?.config;
  return config?.status === NODE_STATUS.RUN && Boolean(config?.workflowType);
};

const getPossibleOutcomes = (workflowType?: string): NodeOutcome[] => {
  switch (workflowType) {
    case WORKFLOW_TYPE.STOP_SCRIPT:
      return []; // the run ends here
    case WORKFLOW_TYPE.LOOP:
      return [NodeOutcome.SUCCESS, NodeOutcome.LOOP_DONE];
    case WORKFLOW_TYPE.CHECK_CONDITION:
      return [
        NodeOutcome.SUCCESS,
        NodeOutcome.FAILED,
        NodeOutcome.CONDITION_FALSE,
      ];
    default:
      return [NodeOutcome.SUCCESS, NodeOutcome.FAILED];
  }
};

// "on success" = Terminate means "end here", so that output needs no connection
const getOpenOutputIssue = (
  node: INode,
  outcome: NodeOutcome,
): WorkflowIssueType | null => {
  const { onSuccess, onError } = node.data?.config || {};
  if (
    outcome === NodeOutcome.SUCCESS &&
    onSuccess !== NODE_ACTION.TERMINATE_THREAD_AND_MARK_DONE
  ) {
    return WorkflowIssueType.SUCCESS_NOT_CONNECTED;
  }
  if (outcome === NodeOutcome.FAILED && onError === NODE_ACTION.CONTINUE_RUN) {
    return WorkflowIssueType.ERROR_NOT_CONNECTED;
  }
  return null;
};

// only looks at the nodes a profile can reach
export const checkWorkflow = (
  nodes: INode[],
  edges: IEdge[],
): WorkflowIssue[] => {
  const firstNodeId = getFirstStep(nodes, edges).nodeId;
  if (!firstNodeId) {
    return [{ nodeId: "", type: WorkflowIssueType.NO_FIRST_NODE }];
  }

  const issues: WorkflowIssue[] = [];
  const reachableIds = new Set<string>([firstNodeId]);
  // ids added here are also visited by this loop
  for (const nodeId of reachableIds) {
    const node = nodes.find((candidate) => candidate.id === nodeId);
    if (!node || node.type === NODE_TYPE.END_NODE) {
      continue;
    }
    if (!isNodeReady(node)) {
      issues.push({ nodeId, type: WorkflowIssueType.NODE_NOT_READY });
    }

    getPossibleOutcomes(node.data?.config?.workflowType).forEach((outcome) => {
      const nextNodeId = getNextStep(nodes, edges, nodeId, { outcome }).nodeId;
      if (nextNodeId) {
        reachableIds.add(nextNodeId);
        return;
      }
      const issueType = getOpenOutputIssue(node, outcome);
      if (issueType) {
        issues.push({ nodeId, type: issueType });
      }
    });
  }

  return issues;
};

export const formatWorkflowIssues = (
  issues: WorkflowIssue[],
  nodes: INode[],
): string => {
  return issues
    .map((issue) => {
      const config = nodes.find((node) => node.id === issue.nodeId)?.data
        ?.config;
      const nodeName = config?.name || config?.workflowType || "";
      return `${nodeName} ${ISSUE_TEXT[issue.type]}`.trim();
    })
    .join("; ");
};
