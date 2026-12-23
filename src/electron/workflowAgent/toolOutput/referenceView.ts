// Reference workflows: what the model sees from a sample workflow
import _ from "lodash";
import { NODE_TYPE, WORKFLOW_TYPE } from "@/electron/constant";
import { getCatalogEntry } from "../catalog/registry";
import { listOutputVariableNames } from "../catalog/outputVariables";
import { getValueAtPath, isValuePresent } from "../catalog/configPath";
import type { FieldSpec } from "../catalog/types";
import { isErrorEdge, type EditorNode } from "../graph/editorData";
import { getSkipCondition } from "../graph/nodeConfig";
import type { WorkflowCanvas } from "../session";
import { isSecretKey, isSecretValue } from "./secretFields";
import { getConfig } from "./workflowSummary";

const AMOUNT_PATH_PATTERN = /amount|balance|price|value|quantity|number/i;

// Hides the user's own data in one field: secrets are removed, and amounts,
// addresses and RPC groups become placeholders like <amount>
const abstractFieldValue = (fieldSpec: FieldSpec, value: unknown): unknown => {
  if (
    fieldSpec.sensitive ||
    isSecretKey(fieldSpec.path) ||
    isSecretValue(value)
  ) {
    return undefined;
  }
  if (fieldSpec.path === "nodeEndpointGroupId") {
    return "<rpcGroup>";
  }
  if (typeof value === "string" && value.includes("{{")) {
    return value; // a variable name is structure, not a value
  }
  if (fieldSpec.type === "address") {
    return "<address>";
  }
  if (
    (fieldSpec.type === "number" || fieldSpec.type === "string") &&
    AMOUNT_PATH_PATTERN.test(fieldSpec.path)
  ) {
    return "<amount>";
  }

  return value;
};

// the steps in the order they run
const getStepsInOrder = (canvas: WorkflowCanvas): EditorNode[] => {
  const startNode = canvas.nodes.find(
    (node) => node.type === NODE_TYPE.START_NODE,
  );
  const edges = _.sortBy(canvas.edges, isErrorEdge);
  const reachedIds = new Set(startNode ? [startNode.id] : []);
  // ids added here are also visited by this loop
  for (const nodeId of reachedIds) {
    edges
      .filter((edge) => edge.source === nodeId)
      .forEach((edge) => reachedIds.add(edge.target));
  }

  const nodeById = _.keyBy(canvas.nodes, "id");
  return _.uniq([...reachedIds, ..._.map(canvas.nodes, "id")])
    .map((nodeId) => nodeById[nodeId])
    .filter((node) => node?.type === NODE_TYPE.CUSTOM_NODE);
};

// A safe, short copy of a reference workflow for the AI: it shows how the workflow
// is built (steps, selectors, conditions, branches, variable names), without the
// user's amounts, addresses, RPC groups and secrets, so they are never copied
export const abstractWorkflow = (canvas: WorkflowCanvas) => {
  const nodes = getStepsInOrder(canvas);
  const stepById = new Map(nodes.map((node, index) => [node.id, index + 1]));
  const variables = new Set<string>();

  const steps = nodes.map((node, index) => {
    const config = getConfig(node);
    const step = {
      step: index + 1,
      type: String(config.workflowType || ""),
      name: String(config.name || ""),
    };
    const entry = getCatalogEntry(config.workflowType as WORKFLOW_TYPE);
    if (!entry) {
      // the agent cannot create this type; shown for structure only
      return { ...step, notCreatable: true };
    }

    const fields: Record<string, unknown> = {};
    entry.agentFields.forEach((fieldSpec) => {
      const value = getValueAtPath(config, fieldSpec.path);
      if (isValuePresent(value)) {
        fields[fieldSpec.path] = abstractFieldValue(fieldSpec, value);
      }
    });
    listOutputVariableNames(entry, (fieldPath) =>
      getValueAtPath(config, fieldPath),
    ).forEach((name) => variables.add(name));

    return { ...step, fields, skipWhen: getSkipCondition(config) || undefined };
  });

  const edges = canvas.edges
    .filter((edge) => stepById.has(edge.source) && stepById.has(edge.target))
    .map((edge) => ({
      from: stepById.get(edge.source),
      to: stepById.get(edge.target),
      branch: isErrorEdge(edge) ? "error" : "success",
    }));

  const notes = canvas.nodes
    .filter((node) => node.type === NODE_TYPE.COMMENT_NODE)
    .map((node) => String(getConfig(node).content || ""))
    .filter((text) => text !== "" && !isSecretValue(text));

  return { steps, edges, variables: [...variables].sort(), notes };
};

export const listWorkflowTypes = (canvas: WorkflowCanvas): string[] => {
  const types = canvas.nodes
    .filter((node) => node.type === NODE_TYPE.CUSTOM_NODE)
    .map((node) => String(getConfig(node).workflowType || ""));
  return _.uniq(_.compact(types));
};
