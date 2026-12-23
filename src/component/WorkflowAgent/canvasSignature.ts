import type { Edge, Node } from "@xyflow/react";

// The workflow as text, to check if the user changed it after the agent's proposal.
// Clicking or moving a node doesn't count as a change.
export const getCanvasSignature = (nodes: Node[], edges: Edge[]): string =>
  JSON.stringify({
    nodes: nodes.map(({ id, type, data }) => ({ id, type, data })),
    edges: edges.map((edge) => ({
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle,
      conditionType: (edge as any).conditionType,
    })),
  });
