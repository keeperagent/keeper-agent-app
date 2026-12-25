// What an edit changed in a workflow: the counts on the proposal card, and the changed fields the agent sees
import _ from "lodash";
import type { EditorEdge, EditorNode } from "./editorData";

type NodeChange = { nodeId: string; changedPaths: string[] };
type EdgeRef = Pick<EditorEdge, "source" | "target" | "type">;

export type WorkflowDiff = {
  addedNodeIds: string[];
  removedNodeIds: string[];
  changedNodes: NodeChange[];
  addedEdges: EdgeRef[];
  removedEdges: EdgeRef[];
};

type WorkflowData = { nodes: EditorNode[]; edges: EditorEdge[] };

// Paths of the changed values, e.g. ["name", "swapInput.amount"].
// A group that is new or removed is one path, e.g. ["skipSetting"].
const getChangedPaths = (before: any, after: any, path = ""): string[] => {
  if (_.isEqual(before, after)) {
    return [];
  }
  if (!_.isPlainObject(before) || !_.isPlainObject(after)) {
    return [path];
  }
  return _.union(_.keys(before), _.keys(after)).flatMap((key) =>
    getChangedPaths(before[key], after[key], path ? `${path}.${key}` : key),
  );
};

const getChangedNodes = (
  before: WorkflowData,
  after: WorkflowData,
): NodeChange[] => {
  const beforeById = _.keyBy(before.nodes, "id");
  return after.nodes
    .filter((node) => beforeById[node.id])
    .map((node) => ({
      nodeId: node.id,
      changedPaths: getChangedPaths(
        beforeById[node.id].data.config || {},
        node.data.config || {},
      ),
    }))
    .filter((change) => change.changedPaths.length > 0);
};

const toEdgeRef = ({ source, target, type }: EditorEdge): EdgeRef => ({
  source,
  target,
  type,
});

const toEdgeKey = ({ source, target, type }: EdgeRef): string =>
  `${source}>${target}>${type}`;

export const diffWorkflow = (
  before: WorkflowData,
  after: WorkflowData,
): WorkflowDiff => {
  const beforeEdges = before.edges.map(toEdgeRef);
  const afterEdges = after.edges.map(toEdgeRef);
  return {
    addedNodeIds: _.differenceBy(after.nodes, before.nodes, "id").map(
      (node) => node.id,
    ),
    removedNodeIds: _.differenceBy(before.nodes, after.nodes, "id").map(
      (node) => node.id,
    ),
    changedNodes: getChangedNodes(before, after),
    addedEdges: _.differenceBy(afterEdges, beforeEdges, toEdgeKey),
    removedEdges: _.differenceBy(beforeEdges, afterEdges, toEdgeKey),
  };
};
