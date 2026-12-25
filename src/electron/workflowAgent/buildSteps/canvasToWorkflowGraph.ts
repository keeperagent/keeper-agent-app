import _ from "lodash";
import { NODE_TYPE, WORKFLOW_TYPE } from "@/electron/constant";
import { getCatalogEntry } from "../catalog/registry";
import { isValuePresent } from "../catalog/configPath";
import { getSkipCondition, ON_ERROR_ACTION } from "../graph/nodeConfig";
import {
  OnErrorAction,
  type WorkflowGraph,
  type WorkflowNode,
} from "../graph/schema";
import type { WorkflowCanvas } from "../session";

const onErrorByAction = _.invert(ON_ERROR_ACTION) as any;

// one step of the canvas in the shape the agent writes, with only the settings the agent knows
const toWorkflowNode = (
  node: WorkflowCanvas["nodes"][number],
): WorkflowNode => {
  const config = node.data?.config || {};
  const type = config.workflowType as WORKFLOW_TYPE;
  const entry = getCatalogEntry(type);
  const fields: Record<string, unknown> = {};

  (entry?.agentFields || []).forEach((fieldSpec) => {
    const value = _.get(config, fieldSpec.path);
    if (isValuePresent(value)) {
      fields[fieldSpec.path] = value;
    }
  });
  const workflowNode: WorkflowNode = {
    ref: node.id,
    section: "",
    type,
    name: String(config.name || type || ""),
    fields,
  };
  const skipWhen = getSkipCondition(config);
  if (skipWhen) {
    workflowNode.skipWhen = skipWhen;
  }
  const onError = onErrorByAction[String(config.onError || "")];
  if (onError && onError !== OnErrorAction.STOP) {
    workflowNode.onError = onError;
  }
  return workflowNode;
};

// ids of the nodes that can run: connected to Start, directly or through others
export const getConnectedIds = ({
  nodes,
  edges,
}: Pick<WorkflowCanvas, "nodes" | "edges">): Set<string> => {
  const connectedIds = new Set(
    nodes
      .filter((node) => node.type === NODE_TYPE.START_NODE)
      .map((node) => node.id),
  );
  // ids added here are also visited by this loop
  for (const nodeId of connectedIds) {
    edges
      .filter((edge) => edge.source === nodeId)
      .forEach((edge) => connectedIds.add(edge.target));
  }
  return connectedIds;
};

// the canvas in the shape the agent writes, so an edit is checked with the same rules as a new workflow.
// Nodes not connected to Start never run, so they are left out
export const canvasToWorkflowGraph = (
  canvas: WorkflowCanvas,
  options: { workflowVariables?: string[] } = {},
): WorkflowGraph => {
  const connectedIds = getConnectedIds(canvas);
  const flowNodes = canvas.nodes.filter(
    (node) => node.type === NODE_TYPE.CUSTOM_NODE && connectedIds.has(node.id),
  );
  const flowIds = new Set(flowNodes.map((node) => node.id));

  return {
    summary: "",
    variables: (options.workflowVariables || []).map((name) => ({
      name,
      description: "workflow variable",
    })),
    sections: [],
    nodes: flowNodes.map(toWorkflowNode),
    edges: canvas.edges
      .filter((edge) => flowIds.has(edge.source) && flowIds.has(edge.target))
      .map((edge) => ({
        from: edge.source,
        to: edge.target,
        branch: edge.type,
      })),
  };
};
