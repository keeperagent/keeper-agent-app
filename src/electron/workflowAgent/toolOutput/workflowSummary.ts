// get_current_workflow: a compact view of the editor's workflow for the model, plus a hash the proposal is bound to
import _ from "lodash";
import { NODE_TYPE, WORKFLOW_TYPE } from "@/electron/constant";
import { getCatalogEntry } from "../catalog/registry";
import { listOutputVariableNames } from "../catalog/outputVariables";
import { getValueAtPath, isValuePresent } from "../catalog/configPath";
import type { WorkflowCanvas } from "../session";
import { isErrorEdge, type EditorNode } from "../graph/editorData";
import { hashValue } from "../graph/hash";
import { getSkipCondition } from "../graph/nodeConfig";
import { HIDDEN_VALUE, isSecretValue, redactConfig } from "./secretFields";

export const getConfig = (node: EditorNode): Record<string, unknown> =>
  (node.data?.config || {}) as Record<string, unknown>;

// positions are left out: moving a node is not a change to the workflow
export const hashWorkflow = (canvas: WorkflowCanvas): string => {
  const nodes = canvas.nodes.map(({ id, type, data }) => ({ id, type, data }));
  const edges = canvas.edges.map(({ source, target, conditionType }) => ({
    source,
    target,
    conditionType,
  }));
  return hashValue({
    nodes: _.sortBy(nodes, "id"),
    edges: _.sortBy(edges, ["source", "target", "conditionType"]),
  });
};

const summarizeNode = (node: EditorNode) => {
  const config = redactConfig(getConfig(node));
  const entry = getCatalogEntry(config.workflowType);
  const keyFields = (entry?.agentFields || [])
    .map(({ path }) => [path, getValueAtPath(config, path)])
    .filter(([, value]) => isValuePresent(value));

  return {
    id: node.id,
    type: String(config.workflowType || ""),
    name: String(config.name || ""),
    editable: Boolean(entry),
    keyFields: Object.fromEntries(keyFields),
    skipPlain: getSkipCondition(config)?.plain || undefined,
  };
};

const getDefinedVariables = (node: EditorNode) => {
  const config = getConfig(node);
  const entry = getCatalogEntry(config.workflowType as WORKFLOW_TYPE);
  if (!entry) {
    return [];
  }
  return listOutputVariableNames(entry, (fieldPath) =>
    getValueAtPath(config, fieldPath),
  ).map((name) => ({ name, definedBy: node.id }));
};

export const summarizeWorkflow = (
  canvas: WorkflowCanvas,
  options: { nodeIds?: string[]; workflowVariables?: string[] } = {},
) => {
  const { nodeIds = [], workflowVariables = [] } = options;
  const flowNodes = canvas.nodes.filter(
    (node) => node.type === NODE_TYPE.CUSTOM_NODE,
  );
  const startNode = canvas.nodes.find(
    (node) => node.type === NODE_TYPE.START_NODE,
  );

  const comments = canvas.nodes
    .filter((node) => node.type === NODE_TYPE.COMMENT_NODE)
    .map((node) => {
      const config = getConfig(node);
      const text = String(config.content || config.name || "");
      return { id: node.id, text: isSecretValue(text) ? HIDDEN_VALUE : text };
    });

  const edges = canvas.edges.map((edge) => ({
    source: edge.source,
    target: edge.target,
    branch: isErrorEdge(edge) ? "error" : "success",
  }));

  const variables = [
    ...workflowVariables.map((name) => ({ name, definedBy: "user" })),
    ...flowNodes.flatMap(getDefinedVariables),
  ];

  const requestedNodes = canvas.nodes
    .filter((node) => nodeIds.includes(node.id))
    .map((node) => [node.id, redactConfig(getConfig(node))]);

  return {
    workflowHash: hashWorkflow(canvas),
    startNodeId: startNode?.id || null,
    nodes: flowNodes.map(summarizeNode),
    comments,
    edges,
    variables,
    full: nodeIds.length > 0 ? Object.fromEntries(requestedNodes) : undefined,
  };
};
