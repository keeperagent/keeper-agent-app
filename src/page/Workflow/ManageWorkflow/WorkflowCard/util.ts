import { Edge, Node } from "@xyflow/react";
import { EDGE_HANDLE } from "@/config/constant";
import { NODE_TYPE, WORKFLOW_TYPE } from "@/electron/constant";

const PROCESSOR_SIZE = { width: 150, height: 66 };
const CIRCLE_SIZE = { width: 40, height: 40 };
const PADDING = 40;
// a workflow with few nodes is not zoomed in more than this
const MIN_VIEW_WIDTH = 900;
const MIN_VIEW_HEIGHT = 300;

// About how big the picture is on the card, in px
const PICTURE_SIZE = { width: 290, height: 130 };
// How big a box and a Start/End circle should look on the card, in px
const BOX_SIZE = { width: 22, height: 14 };
const DOT_SIZE = 9;
// In a big workflow boxes get smaller than that, so they do not overlap
const MAX_BOX_HEIGHT = 66;
const ARC_DEPTH = 50;

const COLOR_START = "#7fc8a9";
const COLOR_END = "#ff6767";

const BRIGHT_COLORS = [
  "#6e62f2",
  "#38bdf8",
  "#ec4899",
  "#2dd4bf",
  "#f59e0b",
  "#22c55e",
  "#c084fc",
  "#facc15",
  "#a3e635",
  "#3b82f6",
  "#06b6d4",
  "#10b981",
  "#d946ef",
  "#f97316",
  "#818cf8",
  "#f472b6",
  "#4ade80",
  "#fbbf24",
  "#0ea5e9",
  "#a8a29e",
];
const LIST_TYPE: string[] = Object.values(WORKFLOW_TYPE);

export type IPreviewNode = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  isCircle: boolean;
};

export type IPreviewEdge = {
  id: string;
  path: string;
  isError: boolean;
};

export type IPreview = {
  nodes: IPreviewNode[];
  edges: IPreviewEdge[];
  viewBox: string;
  processorCount: number;
};

const EMPTY_PREVIEW: IPreview = {
  nodes: [
    {
      id: "start",
      x: 286,
      y: 136,
      width: 28,
      height: 28,
      color: COLOR_START,
      isCircle: true,
    },
    {
      id: "end",
      x: 586,
      y: 136,
      width: 28,
      height: 28,
      color: COLOR_END,
      isCircle: true,
    },
  ],
  edges: [{ id: "start-end", path: "M314 150 L586 150", isError: false }],
  viewBox: `0 0 ${MIN_VIEW_WIDTH} ${MIN_VIEW_HEIGHT}`,
  processorCount: 0,
};

const parseWorkflowData = (data?: string): { nodes: Node[]; edges: Edge[] } => {
  try {
    const workflowData = JSON.parse(data || "{}");
    const { nodes, edges } = workflowData || {};
    return {
      nodes: Array.isArray(nodes) ? nodes : [],
      edges: Array.isArray(edges) ? edges : [],
    };
  } catch {
    return { nodes: [], edges: [] };
  }
};

const getWorkflowType = (node: Node): string =>
  (node?.data?.config as any)?.workflowType || "";

/**
 * Give each processor type in one workflow its own color.
 * Example: Open URL, Click, Scroll, Click -> 3 colors, both Click are the same.
 * A color is used twice only when the workflow has more than 20 types.
 */
const getMapTypeColor = (nodes: Node[]): Map<string, string> => {
  const listType = new Set(
    nodes
      .filter((node) => node.type === NODE_TYPE.CUSTOM_NODE)
      .map(getWorkflowType),
  );
  const mapColor = new Map<string, string>();
  const usedColors = new Set<string>();
  listType.forEach((type) => {
    const firstIndex =
      Math.max(LIST_TYPE.indexOf(type), 0) % BRIGHT_COLORS.length;
    const color =
      [
        ...BRIGHT_COLORS.slice(firstIndex),
        ...BRIGHT_COLORS.slice(0, firstIndex),
      ].find((item) => !usedColors.has(item)) || BRIGHT_COLORS[firstIndex];
    mapColor.set(type, color);
    usedColors.add(color);
  });
  return mapColor;
};

const getNodeColor = (node: Node, mapColor: Map<string, string>): string => {
  if (node.type === NODE_TYPE.START_NODE) {
    return COLOR_START;
  }
  if (node.type === NODE_TYPE.END_NODE) {
    return COLOR_END;
  }
  return mapColor.get(getWorkflowType(node)) || BRIGHT_COLORS[0];
};

const formatNode = (
  node: Node,
  mapColor: Map<string, string>,
): IPreviewNode => {
  const isCircle = node.type !== NODE_TYPE.CUSTOM_NODE;
  const defaultSize = isCircle ? CIRCLE_SIZE : PROCESSOR_SIZE;
  return {
    id: node.id,
    x: node.position?.x || 0,
    y: node.position?.y || 0,
    width: node.measured?.width || defaultSize.width,
    height: node.measured?.height || defaultSize.height,
    color: getNodeColor(node, mapColor),
    isCircle,
  };
};

type IView = { x: number; y: number; width: number; height: number };

// the area that covers all nodes, the svg is scaled to fit it
const getView = (nodes: IPreviewNode[]): IView => {
  const left = Math.min(...nodes.map((node) => node.x)) - PADDING;
  const top = Math.min(...nodes.map((node) => node.y)) - PADDING;
  const right = Math.max(...nodes.map((node) => node.x + node.width)) + PADDING;
  const bottom =
    Math.max(...nodes.map((node) => node.y + node.height)) + PADDING;

  const width = Math.max(right - left, MIN_VIEW_WIDTH);
  const height = Math.max(bottom - top, MIN_VIEW_HEIGHT);

  return {
    x: (left + right - width) / 2,
    y: (top + bottom - height) / 2,
    width,
    height,
  };
};

// change the size of a node but keep its center in place
const resizeNode = (node: IPreviewNode, view: IView): IPreviewNode => {
  const unitPerPixel = Math.max(
    view.width / PICTURE_SIZE.width,
    view.height / PICTURE_SIZE.height,
  );
  const boxHeight = Math.min(BOX_SIZE.height * unitPerPixel, MAX_BOX_HEIGHT);
  const boxWidth = (boxHeight * BOX_SIZE.width) / BOX_SIZE.height;
  const dotSize = (boxHeight * DOT_SIZE) / BOX_SIZE.height;

  const width = node.isCircle ? dotSize : boxWidth;
  const height = node.isCircle ? dotSize : boxHeight;

  return {
    ...node,
    x: node.x + (node.width - width) / 2,
    y: node.y + (node.height - height) / 2,
    width,
    height,
  };
};

const getEdgePath = (
  source: IPreviewNode,
  target: IPreviewNode,
  isError: boolean,
): string => {
  const sourceX = source.x + source.width / 2;
  const sourceY = source.y + source.height / 2;
  const targetX = target.x + target.width / 2;
  const targetY = target.y + target.height / 2;
  const directionX = targetX >= sourceX ? 1 : -1;
  const directionY = targetY >= sourceY ? 1 : -1;
  const isSameRow = Math.abs(targetY - sourceY) <= MAX_BOX_HEIGHT;
  const isSameColumn = Math.abs(targetX - sourceX) <= PROCESSOR_SIZE.width / 2;

  // Points where the line touches the left/right side and the top/bottom side
  const sourceSideX = sourceX + (directionX * source.width) / 2;
  const targetSideX = targetX - (directionX * target.width) / 2;
  const sourceEdgeY = sourceY + (directionY * source.height) / 2;
  const targetEdgeY = targetY - (directionY * target.height) / 2;

  // An error line, or a line going back (a loop), in the same row goes under
  // the boxes, so it is not hidden behind them
  const isGoingBack = directionX < 0;
  if ((isError || isGoingBack) && isSameRow && !isSameColumn) {
    const startY = sourceY + source.height / 2;
    const endY = targetY + target.height / 2;
    const arcY = Math.max(startY, endY) + ARC_DEPTH;
    return `M${sourceX} ${startY} C${sourceX} ${arcY}, ${targetX} ${arcY}, ${targetX} ${endY}`;
  }

  if (isError && !isSameColumn) {
    const middleX = (sourceX + targetSideX) / 2;
    return `M${sourceX} ${sourceEdgeY} C${sourceX} ${targetY}, ${middleX} ${targetY}, ${targetSideX} ${targetY}`;
  }

  // A line that goes back to the start of the next row is drawn between the rows
  const isNextRow = directionX < 0 && !isSameRow;
  const isHorizontal =
    Math.abs(targetX - sourceX) >= Math.abs(targetY - sourceY) && !isNextRow;
  if (isHorizontal) {
    const middleX = (sourceSideX + targetSideX) / 2;
    return `M${sourceSideX} ${sourceY} C${middleX} ${sourceY}, ${middleX} ${targetY}, ${targetSideX} ${targetY}`;
  }

  const middleY = (sourceEdgeY + targetEdgeY) / 2;
  return `M${sourceX} ${sourceEdgeY} C${sourceX} ${middleY}, ${targetX} ${middleY}, ${targetX} ${targetEdgeY}`;
};

// turn the saved workflow into a small picture: boxes and lines
export const getPreview = (data?: string): IPreview => {
  const workflowData = parseWorkflowData(data);
  const mapColor = getMapTypeColor(workflowData.nodes);
  const savedNodes = workflowData.nodes
    .filter((node: Node) => node.type !== NODE_TYPE.COMMENT_NODE)
    .map((node: Node) => formatNode(node, mapColor));
  const processorCount = savedNodes.filter((node) => !node.isCircle).length;
  if (processorCount === 0) {
    return EMPTY_PREVIEW;
  }

  const view = getView(savedNodes);
  const nodes = savedNodes.map((node) => resizeNode(node, view));
  const mapNode = new Map(nodes.map((node) => [node.id, node]));
  const edges: IPreviewEdge[] = [];
  workflowData.edges.forEach((edge: Edge) => {
    const source = mapNode.get(edge.source);
    const target = mapNode.get(edge.target);
    if (!source || !target) {
      return;
    }
    const isError = edge.sourceHandle === EDGE_HANDLE.ERROR;
    edges.push({
      id: edge.id,
      path: getEdgePath(source, target, isError),
      isError,
    });
  });

  const viewBox = `${view.x} ${view.y} ${view.width} ${view.height}`;
  return { nodes, edges, viewBox, processorCount };
};
