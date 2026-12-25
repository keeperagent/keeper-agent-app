import { NODE_TYPE } from "@/electron/constant";
import type { EditorEdge, EditorNode } from "./graph/editorData";

export type WorkflowCanvas = {
  nodes: EditorNode[];
  edges: EditorEdge[];
};

export const checkCanvasEmpty = (nodes: { type?: string }[]): boolean =>
  nodes.every(
    (node) =>
      node.type === NODE_TYPE.START_NODE || node.type === NODE_TYPE.END_NODE,
  );

export type WorkflowAgentSession = {
  isCanvasEmpty: boolean;
  workflowId?: number;
  campaignId?: number;
  selectedNodeIds: string[];
  referenceWorkflowIds: number[];
  referenceGroupIds: number[];
  // the editor's current nodes and edges, including unsaved changes
  getCanvas: () => WorkflowCanvas | null;
  // the user's messages of this conversation
  requestText?: string;
};
