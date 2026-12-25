// Node and edge shapes exactly as the workflow editor saves them,
// without the ReactFlow runtime fields (measured, selected, markerEnd, style)
import { uid } from "uid";
import { NODE_TYPE } from "@/electron/constant";
import { EdgeConditionType } from "@/electron/simulator/workflow/common";

export enum EdgeKind {
  SUCCESS = "SUCCESS",
  ERROR = "ERROR",
}

export type EditorNode = {
  id: string;
  type: string; // NODE_TYPE
  position: { x: number; y: number };
  // START/END: {}; other nodes: { config, version }
  data: { config?: Record<string, unknown>; version?: string };
};

export type EditorEdge = {
  id: string;
  type: EdgeKind;
  source: string;
  target: string;
  sourceHandle?: EdgeKind; // absent on edges from the start node
  data: { withQueue: boolean };
  conditionType: EdgeConditionType;
};

// Same as the editor's getNewNodeId (uid(15)).
const createEditorId = (): string => uid(15);

const ORIGIN = { x: 0, y: 0 };

export const createEditorNode = (
  type: string,
  data: EditorNode["data"] = {},
): EditorNode => ({
  id: createEditorId(),
  type,
  position: ORIGIN,
  data,
});

export const createEditorEdge = (
  source: EditorNode,
  targetId: string,
  kind: EdgeKind,
): EditorEdge => {
  const isFromStart = source.type === NODE_TYPE.START_NODE;
  const edge: EditorEdge = {
    id: createEditorId(),
    type: kind,
    source: source.id,
    target: targetId,
    data: { withQueue: !isFromStart },
    conditionType:
      kind === EdgeKind.ERROR
        ? EdgeConditionType.ON_ERROR
        : EdgeConditionType.ON_SUCCESS,
  };
  if (!isFromStart) {
    edge.sourceHandle = kind;
  }
  return edge;
};
