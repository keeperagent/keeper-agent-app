// Edits a workflow that already has nodes. The agent sends a list of small
// edits, and this file applies them one by one to a copy of the workflow:
//   { action: "rename", nodeId: "abc", name: "Swap SOL" }
//   { action: "add", node: { ref: "n1", ... }, after: "abc" }
//   { action: "update", nodeId: "n1", fields: { message: "Done" } }
import _ from "lodash";
import { NODE_TYPE, WORKFLOW_TYPE } from "@/electron/constant";
import { NODE_ACTION } from "@/electron/simulator/constant";
import { getCatalogEntry } from "../catalog/registry";
import type { CatalogEntry } from "../catalog/types";
import { checkAgentFields } from "./fieldCheck";
import {
  EdgeKind,
  createEditorEdge,
  createEditorNode,
  type EditorEdge,
  type EditorNode,
} from "./editorData";
import { diffWorkflow, type WorkflowDiff } from "./diff";
import {
  buildNodeConfig,
  toNodeBadge,
  toSkipSetting,
  updateNodeConfig,
  type NodeBadge,
  type NodeConfigContext,
} from "./nodeConfig";
import type { PatchOperation } from "./schema";

export type CompiledPatch = {
  nodes: EditorNode[];
  edges: EditorEdge[];
  diff: WorkflowDiff;
  badges: NodeBadge[]; // for nodes the patch added or changed
  nodeIdByRef: Record<string, string>;
};

export class PatchError extends Error {
  constructor(
    public operationIndex: number,
    message: string,
  ) {
    super(`operation ${operationIndex + 1}: ${message}`);
  }
}

// one kind of operation, e.g. Operation<"add">
type Operation<Action> = Extract<PatchOperation, { action: Action }>;

const getConfig = (node: EditorNode): Record<string, unknown> =>
  node.data.config || {};

const isStartOrEnd = (node: EditorNode): boolean =>
  node.type === NODE_TYPE.START_NODE || node.type === NODE_TYPE.END_NODE;

const getDefaultSettings = (entry: CatalogEntry): Record<string, unknown> => ({
  ...entry.commonDefaults,
  onError: entry.fixedDefaults.onError,
});

// The sleep, timeout, retry and onError the user changed, when the new type has
// them too. A default is not kept: a click waits 10 seconds, a swap needs 35.
const getChangedSettings = (
  oldConfig: Record<string, unknown>,
  oldEntry: CatalogEntry,
  newEntry: CatalogEntry,
): Record<string, unknown> => {
  const oldDefaults = getDefaultSettings(oldEntry);
  const newDefaults = getDefaultSettings(newEntry);
  const changedSettings = _.pickBy(
    _.pick(oldConfig, ["sleep", "timeout", "retry", "onError"]),
    (value, key) =>
      !_.isNil(value) &&
      value !== oldDefaults[key] &&
      newDefaults[key] !== undefined,
  );

  // "try again" was chosen for a step without money
  if (newEntry.movesFunds && !oldEntry.movesFunds) {
    delete changedSettings.retry;
    if (changedSettings.onError === NODE_ACTION.RERUN_THREAD) {
      delete changedSettings.onError;
    }
  }
  return changedSettings;
};

export const compilePatch = async (
  operations: PatchOperation[],
  current: { nodes: EditorNode[]; edges: EditorEdge[] },
  context: NodeConfigContext = {},
): Promise<CompiledPatch> => {
  let nodes = [...current.nodes];
  let edges = [...current.edges];
  const nodeIdByRef: Record<string, string> = {};
  const badgeByNodeId = new Map<string, NodeBadge>();
  let operationIndex = 0; // the operation being applied, for error messages

  const createError = (message: string) =>
    new PatchError(operationIndex, message);

  const getNode = (nodeIdOrRef: string): EditorNode => {
    const nodeId = nodeIdByRef[nodeIdOrRef] || nodeIdOrRef;
    const node = nodes.find((existingNode) => existingNode.id === nodeId);
    if (!node) {
      throw createError(`no node "${nodeIdOrRef}"`);
    }
    return node;
  };

  const replaceNode = (updatedNode: EditorNode) => {
    nodes = nodes.map((node) =>
      node.id === updatedNode.id ? updatedNode : node,
    );
  };

  const setConfig = (node: EditorNode, config: Record<string, unknown>) => {
    replaceNode({ ...node, data: { ...node.data, config } });
  };

  // the catalog entry of a node the agent may edit
  const getEditableEntry = (node: EditorNode): CatalogEntry => {
    const workflowType = getConfig(node).workflowType as WORKFLOW_TYPE;
    const entry = workflowType ? getCatalogEntry(workflowType) : null;
    if (!entry) {
      throw createError(
        `${workflowType || node.type} nodes cannot be edited by the agent`,
      );
    }
    return entry;
  };

  const findEdge = (sourceId: string, kind: EdgeKind) =>
    edges.find((edge) => edge.source === sourceId && edge.type === kind);

  const removeEdges = (edgesToRemove: EditorEdge[]) => {
    edges = edges.filter((edge) => !edgesToRemove.includes(edge));
  };

  const connect = (sourceId: string, targetId: string, kind: EdgeKind) => {
    const source = getNode(sourceId);
    const target = getNode(targetId);
    if (target.type === NODE_TYPE.START_NODE) {
      throw createError("nothing can connect into the start node");
    }
    if (source.type === NODE_TYPE.END_NODE) {
      throw createError("the end node has no outgoing edge");
    }
    if (findEdge(source.id, kind)) {
      throw createError(`"${source.id}" already has its ${kind} edge`);
    }
    edges = [...edges, createEditorEdge(source, target.id, kind)];
    // the runner follows an error edge only when onError is CONTINUE_RUN
    if (kind === EdgeKind.ERROR) {
      setConfig(source, {
        ...getConfig(source),
        onError: NODE_ACTION.CONTINUE_RUN,
      });
    }
  };

  // connects a new node to the step before or after it
  const insertNode = (
    newNode: EditorNode,
    { after, before, branch }: Operation<"add">,
  ) => {
    if (after) {
      const kind = branch || EdgeKind.SUCCESS;
      const oldEdge = findEdge(getNode(after).id, kind);
      if (oldEdge) {
        removeEdges([oldEdge]);
      }
      connect(after, newNode.id, kind);
      if (oldEdge) {
        connect(newNode.id, oldEdge.target, EdgeKind.SUCCESS);
      }
    } else if (before) {
      const beforeId = getNode(before).id;
      const incomingEdges = edges.filter((edge) => edge.target === beforeId);
      removeEdges(incomingEdges);
      incomingEdges.forEach((edge) => {
        connect(edge.source, newNode.id, edge.type);
      });
      connect(newNode.id, beforeId, EdgeKind.SUCCESS);
    }
  };

  const addNode = async (operation: Operation<"add">) => {
    const workflowNode = operation.node;
    if (nodeIdByRef[workflowNode.ref]) {
      throw createError(`ref "${workflowNode.ref}" is used twice`);
    }
    if (operation.after && operation.before) {
      throw createError("use either after or before, not both");
    }
    // the schema already refused types without a catalog entry
    const entry = getCatalogEntry(workflowNode.type) as CatalogEntry;
    const result = await buildNodeConfig({ ...workflowNode, entry }, context);
    const newNode = createEditorNode(entry.nodeType, {
      config: result.config,
      version: entry.version,
    });
    nodes = [...nodes, newNode];
    nodeIdByRef[workflowNode.ref] = newNode.id;
    badgeByNodeId.set(newNode.id, toNodeBadge(newNode.id, entry, result));

    // comments are not connected to anything
    if (entry.nodeType === NODE_TYPE.CUSTOM_NODE) {
      insertNode(newNode, operation);
    }
  };

  const updateNode = async (operation: Operation<"update">) => {
    const node = getNode(operation.nodeId);
    const entry = getEditableEntry(node);
    const problems = checkAgentFields(entry, operation.fields);
    if (problems.length > 0) {
      throw createError(problems.join("; "));
    }
    const result = await updateNodeConfig(
      entry,
      getConfig(node),
      operation.fields,
      context,
    );
    setConfig(node, result.config);
    badgeByNodeId.set(node.id, toNodeBadge(node.id, entry, result));
  };

  const renameNode = (operation: Operation<"rename">) => {
    const node = getNode(operation.nodeId);
    if (isStartOrEnd(node)) {
      throw createError("the start and end nodes have no name");
    }
    setConfig(node, { ...getConfig(node), name: operation.name });
  };

  const replaceNodeType = async (operation: Operation<"replaceType">) => {
    const node = getNode(operation.nodeId);
    const oldEntry = getEditableEntry(node);
    const newEntry = getCatalogEntry(operation.type);
    if (!newEntry || newEntry.nodeType !== NODE_TYPE.CUSTOM_NODE) {
      throw createError(`a node cannot become ${operation.type}`);
    }
    const oldConfig = getConfig(node);
    // fields both types have keep their value
    const keptFields: Record<string, unknown> = {};
    newEntry.agentFields.forEach(({ path }) => {
      const isKept = !operation.keep || operation.keep.includes(path);
      const oldValue = _.get(oldConfig, path);
      if (isKept && oldValue !== undefined) {
        keptFields[path] = oldValue;
      }
    });
    const result = await buildNodeConfig(
      {
        entry: newEntry,
        name: String(oldConfig.name || newEntry.title),
        fields: keptFields,
        savedConfig: oldConfig,
        hasErrorEdge: Boolean(findEdge(node.id, EdgeKind.ERROR)),
      },
      context,
    );
    const config = {
      ...result.config,
      ...getChangedSettings(oldConfig, oldEntry, newEntry),
    };
    // needed for an error edge, and for a node that never fails
    if (result.config.onError === NODE_ACTION.CONTINUE_RUN) {
      config.onError = NODE_ACTION.CONTINUE_RUN;
    }
    if (oldConfig.skipSetting) {
      config.skipSetting = oldConfig.skipSetting;
    }
    replaceNode({
      ...node,
      type: newEntry.nodeType,
      data: { config, version: newEntry.version },
    });
    badgeByNodeId.set(node.id, toNodeBadge(node.id, newEntry, result));
  };

  const removeNode = (operation: Operation<"remove">) => {
    const node = getNode(operation.nodeId);
    if (isStartOrEnd(node)) {
      throw createError("the start and end nodes cannot be removed");
    }
    const incomingEdges = edges.filter((edge) => edge.target === node.id);
    const successEdge = findEdge(node.id, EdgeKind.SUCCESS);
    edges = edges.filter(
      (edge) => edge.source !== node.id && edge.target !== node.id,
    );
    nodes = nodes.filter((existingNode) => existingNode.id !== node.id);
    badgeByNodeId.delete(node.id);
    if (operation.reconnect && successEdge) {
      incomingEdges.forEach((edge) => {
        connect(edge.source, successEdge.target, edge.type);
      });
    }
  };

  const disconnect = (operation: Operation<"disconnect">) => {
    const sourceId = getNode(operation.source).id;
    const targetId = getNode(operation.target).id;
    const edgesBetween = edges.filter(
      (edge) => edge.source === sourceId && edge.target === targetId,
    );
    if (edgesBetween.length === 0) {
      throw createError(
        `no edge from "${operation.source}" to "${operation.target}"`,
      );
    }
    removeEdges(edgesBetween);
  };

  const setSkip = (operation: Operation<"setSkip">) => {
    const node = getNode(operation.nodeId);
    getEditableEntry(node); // throws when the agent may not edit it
    const config = getConfig(node);
    if (operation.skipWhen) {
      setConfig(node, {
        ...config,
        skipSetting: toSkipSetting(operation.skipWhen),
      });
    } else if (config.skipSetting) {
      setConfig(node, {
        ...config,
        skipSetting: { ...(config.skipSetting as object), isSkip: false },
      });
    }
  };

  for (const operation of operations) {
    switch (operation.action) {
      case "add":
        await addNode(operation);
        break;
      case "update":
        await updateNode(operation);
        break;
      case "rename":
        renameNode(operation);
        break;
      case "replaceType":
        await replaceNodeType(operation);
        break;
      case "remove":
        removeNode(operation);
        break;
      case "connect":
        connect(
          operation.source,
          operation.target,
          operation.branch || EdgeKind.SUCCESS,
        );
        break;
      case "disconnect":
        disconnect(operation);
        break;
      case "setSkip":
        setSkip(operation);
        break;
    }
    operationIndex += 1;
  }

  return {
    nodes,
    edges,
    diff: diffWorkflow(current, { nodes, edges }),
    badges: [...badgeByNodeId.values()],
    nodeIdByRef,
  };
};
