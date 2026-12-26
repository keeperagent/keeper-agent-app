import {
  addEdge,
  Edge,
  Node,
  Connection,
  Position,
  XYPosition,
} from "@xyflow/react";
import dagre from "@dagrejs/dagre";
import { uid } from "uid";
import { NODE_TYPE } from "@/electron/constant";
import { NODE_ACTION } from "@/electron/simulator/constant";
import {
  ICampaign,
  IResourceGroup,
  IWorkflowVariable,
  ColumnConfig,
} from "@/electron/type";
import {
  getCampaignAdditionalColumn,
  getResourceColumn,
} from "@/service/tableView";
import { WALLET_VARIABLE, WORKFLOW_TYPE } from "@/electron/constant";

const edgeColorDarkMode = "#e8e8e8";
const edgeColorLightMode = "#212A3E";

// Clean up edges that reference non-existent nodes
export const cleanUpWrongEdge = (edges: Edge[], nodes: Node[]): Edge[] => {
  const nodeIds = new Set(nodes.map((node) => node.id));
  return edges.filter(
    (edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target),
  );
};

export const setContinueOnError = (nodes: Node[], nodeId: string): Node[] =>
  nodes.map((node) => {
    if (node.id !== nodeId) {
      return node;
    }
    const config = {
      ...(node.data?.config as object),
      onError: NODE_ACTION.CONTINUE_RUN,
    };
    return { ...node, data: { ...node.data, config } };
  });

const getVariableFromCampaign = (
  campaign: ICampaign | null,
  translate: any,
) => {
  if (campaign === null) {
    return [];
  }

  const listVariable: IWorkflowVariable[] = [
    {
      label: translate("wallet.walletAddress"),
      variable: WALLET_VARIABLE.WALLET_ADDRESS,
    },
    {
      label: "Phrase",
      variable: WALLET_VARIABLE.WALLET_PHRASE,
    },
    {
      label: translate("wallet.privateKey"),
      variable: WALLET_VARIABLE.WALLET_PRIVATE_KEY,
    },
  ];

  const campaignAdditionalColumn = getCampaignAdditionalColumn(campaign);
  campaignAdditionalColumn?.forEach((column: ColumnConfig) => {
    listVariable.push({
      label: column?.title!,
      variable: column?.variable!,
    });
  });

  campaign.profileGroup?.listResourceGroup?.forEach(
    (resourceGroup: IResourceGroup) => {
      const resourceColumn = getResourceColumn(resourceGroup);
      resourceColumn?.forEach((column: ColumnConfig) => {
        listVariable.push({
          label: column?.title!,
          variable: column?.variable!,
        });
      });
    },
  );

  return listVariable;
};

// ignoredIds is list of "loop" node id, can create cycles if cycle contains "loop" node
const hasCycle = (graph: Edge[], ignoredId: string[]): boolean => {
  const ignoredIdSet = new Set(ignoredId);
  const visited = new Set();
  const stack = new Set();

  function isCyclic(node: any) {
    if (stack.has(node)) {
      return true;
    }

    if (visited.has(node)) {
      return false;
    }

    visited.add(node);
    stack.add(node);

    const neighbors = graph
      .filter((edge: any) => edge.source === node)
      .map((edge: any) => edge.target);

    for (const neighbor of neighbors) {
      if (ignoredIdSet.has(neighbor)) {
        continue; // Skip this neighbor with an ignored ID
      }

      if (isCyclic(neighbor)) {
        return true;
      }
    }

    stack.delete(node);
    return false;
  }

  for (const node of graph.map((edge: any) => edge.source)) {
    if (isCyclic(node)) {
      return true;
    }
  }

  return false;
};

//  each node has only one edge, with node connect with "loop" node
//  or "end" node can has two
const getListNodeCanHaveTwoEdges = (
  newEdges: Edge[],
  nodes: Node[],
): string[] => {
  const loopOrEndNodeId = nodes
    ?.filter(
      (node: Node) =>
        node?.type === NODE_TYPE.END_NODE ||
        (node?.data?.config as any)?.workflowType === WORKFLOW_TYPE.LOOP,
    )
    .map((node: Node) => node.id);

  const listNodeCanHaveTwoEdges = newEdges
    .filter((edge: Edge) => loopOrEndNodeId?.includes(edge?.target))
    .map((edge: Edge) => edge.source);

  return listNodeCanHaveTwoEdges;
};

const checkConnectEdge = (
  currentEdges: Edge[],
  newEdge: Edge | Connection,
  listNodeCanHaveTwoEdges: string[],
): boolean => {
  const sourceNewEdge = newEdge?.source || "";
  const newEdgeHandle = newEdge?.sourceHandle || "";

  // branch edges (success/error handles) are always allowed — each handle can have one edge
  if (newEdgeHandle) {
    const existingEdgeFromSameHandle = currentEdges.find(
      (edge: any) =>
        edge?.source === sourceNewEdge && edge?.sourceHandle === newEdgeHandle,
    );
    if (existingEdgeFromSameHandle) {
      return false;
    }
    return true;
  }

  // node just connected edge can has two edges
  const isHasTwoEdge = listNodeCanHaveTwoEdges.includes(sourceNewEdge);
  const countExistSourceEdge = currentEdges.filter(
    (edge: any) => edge.source === sourceNewEdge,
  ).length;

  // if node just connected can have two edge, check the count of it
  if (
    (isHasTwoEdge && countExistSourceEdge >= 2) ||
    (countExistSourceEdge >= 1 && !isHasTwoEdge)
  ) {
    return false;
  }

  return true;
};

export enum ConnectError {
  INVALID_LOOP = "INVALID_LOOP",
  INVALID_EDGE = "INVALID_EDGE",
}

// why the new line can not be created, null when it is allowed
export const getConnectError = (
  edges: Edge[],
  nodes: Node[],
  connection: Edge | Connection,
): ConnectError | null => {
  const newEdges = addEdge(connection, edges);
  const listLoopNodeId = nodes
    .filter(
      (node: Node) =>
        (node?.data?.config as any)?.workflowType === WORKFLOW_TYPE.LOOP,
    )
    .map((node: Node) => node.id);

  if (hasCycle(newEdges, listLoopNodeId)) {
    return ConnectError.INVALID_LOOP;
  }

  const listNodeCanHaveTwoEdges = getListNodeCanHaveTwoEdges(newEdges, nodes);
  if (!checkConnectEdge(edges, connection, listNodeCanHaveTwoEdges)) {
    return ConnectError.INVALID_EDGE;
  }

  return null;
};

const convertCamelCaseToVariable = (str: string): string => {
  return str
    .replace(/([a-z])([A-Z])/g, "$1_$2") // Add underscore between camelCase boundaries
    .toUpperCase();
};

export type AlignmentLines = {
  vertical: number | null;
  horizontal: number | null;
};

export enum LayoutDirection {
  HORIZONTAL = "LR",
  VERTICAL = "TB",
}

const parseDimension = (value?: number | string): number | undefined => {
  if (typeof value === "number" && !Number.isNaN(value)) {
    return value;
  }
  if (typeof value === "string") {
    const numeric = parseFloat(value);
    return Number.isNaN(numeric) ? undefined : numeric;
  }
  return undefined;
};

const extractDimensionValue = (value: unknown): number | string | undefined => {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value === "string") {
    return value;
  }
  return undefined;
};

const NODE_WIDTH = 150;
const NODE_HEIGHT = 80;
const CIRCLE_NODE_SIZE = 40;
const CIRCLE_NODE_TYPES: string[] = [NODE_TYPE.START_NODE, NODE_TYPE.END_NODE];
const ALIGNMENT_SNAP_DISTANCE = 8;
const BASE_NODE_SEPARATION_X = 80;
const BASE_NODE_SEPARATION_Y = 80;
const EXTRA_HORIZONTAL_GAP = 50;
const EXTRA_VERTICAL_GAP = 0;

const getNodeDimensions = (node: Node) => {
  const style = (node?.style || {}) as Record<string, unknown>;
  const defaultSize = CIRCLE_NODE_TYPES.includes(node?.type || "")
    ? CIRCLE_NODE_SIZE
    : null;
  const width =
    node?.measured?.width ||
    parseDimension(extractDimensionValue(node?.width || undefined)) ||
    parseDimension(extractDimensionValue(style?.width)) ||
    defaultSize ||
    NODE_WIDTH;
  const height =
    node?.measured?.height ||
    parseDimension(extractDimensionValue(node?.height || undefined)) ||
    parseDimension(extractDimensionValue(style?.height)) ||
    defaultSize ||
    NODE_HEIGHT;

  return { width, height };
};

const MAX_NODES_PER_LINE = 6;

const getLayoutedElements = (
  nodes: Node[],
  edges: Edge[],
  direction: LayoutDirection,
) => {
  const isHorizontal = direction === LayoutDirection.HORIZONTAL;

  // Step 1: run dagre to get topology-aware ranks and branch offsets
  const dagreGraph = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({
    rankdir: direction,
    ranksep:
      BASE_NODE_SEPARATION_Y +
      (isHorizontal ? EXTRA_HORIZONTAL_GAP : EXTRA_VERTICAL_GAP),
    nodesep: BASE_NODE_SEPARATION_X,
    edgesep: BASE_NODE_SEPARATION_Y / 2,
  });

  const dimensionMap = new Map<string, { width: number; height: number }>();
  nodes.forEach((node) => {
    const dimensions = getNodeDimensions(node);
    dimensionMap.set(node.id, dimensions);
    dagreGraph.setNode(node.id, dimensions);
  });
  edges.forEach((edge) => dagreGraph.setEdge(edge.source, edge.target));
  dagre.layout(dagreGraph);

  // dagre gives center-based coordinates
  const dagreNodePos = new Map<string, { x: number; y: number }>(
    nodes.map((node) => [node.id, dagreGraph.node(node.id)]),
  );

  // main axis = x for horizontal, y for vertical
  // cross axis = y for horizontal, x for vertical
  const getMain = (nodeId: string) =>
    isHorizontal ? dagreNodePos.get(nodeId)!.x : dagreNodePos.get(nodeId)!.y;
  const getCross = (nodeId: string) =>
    isHorizontal ? dagreNodePos.get(nodeId)!.y : dagreNodePos.get(nodeId)!.x;

  // Step 2: collect unique dagre ranks sorted ascending — each rank = one column/row slot
  const uniqueMainVals = [
    ...new Set(nodes.map((node) => getMain(node.id))),
  ].sort((rankA, rankB) => rankA - rankB);

  const rankIndexMap = new Map<number, number>(
    uniqueMainVals.map((mainVal, index) => [mainVal, index]),
  );

  // No wrapping needed — return dagre output as-is (handles branches correctly)
  if (uniqueMainVals.length <= MAX_NODES_PER_LINE) {
    const newNodes = nodes.map((node) => {
      const pos = dagreNodePos.get(node.id)!;
      const dim = dimensionMap.get(node.id)!;
      return {
        ...node,
        targetPosition: isHorizontal ? Position.Left : Position.Top,
        sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
        position: { x: pos.x - dim.width / 2, y: pos.y - dim.height / 2 },
      };
    });
    return { nodes: newNodes, edges };
  }

  // Step 3: group nodes by rank, compute cross-axis extent per rank
  // (branches at the same rank share a column — preserve dagre's relative offsets)
  const rankToNodes = new Map<number, Node[]>();
  uniqueMainVals.forEach((mainVal) => rankToNodes.set(mainVal, []));
  nodes.forEach((node) => rankToNodes.get(getMain(node.id))!.push(node));

  const rankMinTopEdge = new Map<number, number>();
  const rankCrossExtent = new Map<number, number>();
  uniqueMainVals.forEach((mainVal) => {
    const rankNodes = rankToNodes.get(mainVal)!;
    let minTopEdge = Infinity;
    let maxBottomEdge = -Infinity;
    rankNodes.forEach((node) => {
      const dim = dimensionMap.get(node.id)!;
      const crossCenter = getCross(node.id);
      const crossHalf = isHorizontal ? dim.height / 2 : dim.width / 2;
      minTopEdge = Math.min(minTopEdge, crossCenter - crossHalf);
      maxBottomEdge = Math.max(maxBottomEdge, crossCenter + crossHalf);
    });
    rankMinTopEdge.set(mainVal, minTopEdge);
    rankCrossExtent.set(mainVal, maxBottomEdge - minTopEdge);
  });

  // Step 4: compute cross-axis height per display line (max rank extent in that line)
  const lineCount = Math.ceil(uniqueMainVals.length / MAX_NODES_PER_LINE);
  const lineCrossHeight = new Array<number>(lineCount).fill(0);
  uniqueMainVals.forEach((mainVal) => {
    const rankIdx = rankIndexMap.get(mainVal)!;
    const lineIdx = Math.floor(rankIdx / MAX_NODES_PER_LINE);
    lineCrossHeight[lineIdx] = Math.max(
      lineCrossHeight[lineIdx],
      rankCrossExtent.get(mainVal)!,
    );
  });

  // Cumulative cross-axis start position for each display line
  const crossLineGap = BASE_NODE_SEPARATION_Y * 2;
  const lineCrossStart: number[] = [0];
  for (let lineIdx = 1; lineIdx < lineCount; lineIdx++) {
    lineCrossStart.push(
      lineCrossStart[lineIdx - 1] + lineCrossHeight[lineIdx - 1] + crossLineGap,
    );
  }

  // Step 5: compute snake main-axis position per rank
  let maxMainNodeSize = 0;
  nodes.forEach((node) => {
    const dim = dimensionMap.get(node.id)!;
    maxMainNodeSize = Math.max(
      maxMainNodeSize,
      isHorizontal ? dim.width : dim.height,
    );
  });
  const mainGap =
    BASE_NODE_SEPARATION_X +
    (isHorizontal ? EXTRA_HORIZONTAL_GAP : EXTRA_VERTICAL_GAP);

  const rankDisplayMainStart = new Map<number, number>();
  uniqueMainVals.forEach((mainVal) => {
    const rankIdx = rankIndexMap.get(mainVal)!;
    const lineIdx = Math.floor(rankIdx / MAX_NODES_PER_LINE);
    const posInLine = rankIdx % MAX_NODES_PER_LINE;
    const isLineReverse = lineIdx % 2 === 1;
    const displayPos = isLineReverse
      ? MAX_NODES_PER_LINE - 1 - posInLine
      : posInLine;
    rankDisplayMainStart.set(mainVal, displayPos * (maxMainNodeSize + mainGap));
  });

  // Step 6: apply final positions
  const newNodes = nodes.map((node) => {
    const mainVal = getMain(node.id);
    const rankIdx = rankIndexMap.get(mainVal)!;
    const lineIdx = Math.floor(rankIdx / MAX_NODES_PER_LINE);
    const isLineReverse = lineIdx % 2 === 1;

    const dim = dimensionMap.get(node.id)!;
    const nodeMainSize = isHorizontal ? dim.width : dim.height;
    const crossCenter = getCross(node.id);
    const crossHalf = isHorizontal ? dim.height / 2 : dim.width / 2;

    // Center the node within its column/row slot on the main axis
    const mainStart =
      rankDisplayMainStart.get(mainVal)! + (maxMainNodeSize - nodeMainSize) / 2;

    // Center the rank group within the line height on the cross axis
    const rankExtent = rankCrossExtent.get(mainVal)!;
    const crossAlignOffset = (lineCrossHeight[lineIdx] - rankExtent) / 2;
    const normTopEdge = crossCenter - crossHalf - rankMinTopEdge.get(mainVal)!;
    const finalCrossTopEdge =
      lineCrossStart[lineIdx] + crossAlignOffset + normTopEdge;

    let position: { x: number; y: number };
    let targetPosition: Position;
    let sourcePosition: Position;

    if (isHorizontal) {
      position = { x: mainStart, y: finalCrossTopEdge };
      targetPosition = isLineReverse ? Position.Right : Position.Left;
      sourcePosition = isLineReverse ? Position.Left : Position.Right;
    } else {
      position = { x: finalCrossTopEdge, y: mainStart };
      targetPosition = isLineReverse ? Position.Bottom : Position.Top;
      sourcePosition = isLineReverse ? Position.Top : Position.Bottom;
    }

    return { ...node, position, targetPosition, sourcePosition };
  });

  return { nodes: newNodes, edges };
};

const getDragPosition = (
  nodeId: string,
  nextPosition: { x: number; y: number },
  nodes: Node[],
) => {
  const currentNode = nodes.find((nodeItem) => nodeItem.id === nodeId);
  if (!currentNode) {
    return {
      position: nextPosition,
      guides: { vertical: null, horizontal: null } as AlignmentLines,
    };
  }

  const { width: nodeWidth, height: nodeHeight } =
    getNodeDimensions(currentNode);
  const otherNodes = nodes.filter((nodeItem) => nodeItem.id !== nodeId);

  let snappedX = nextPosition.x;
  let snappedY = nextPosition.y;
  let verticalGuide: number | null = null;
  let horizontalGuide: number | null = null;
  let bestXDiff = ALIGNMENT_SNAP_DISTANCE + 1;
  let bestYDiff = ALIGNMENT_SNAP_DISTANCE + 1;

  const dragLeft = nextPosition.x;
  const dragRight = nextPosition.x + nodeWidth;
  const dragCenterX = nextPosition.x + nodeWidth / 2;
  const dragTop = nextPosition.y;
  const dragBottom = nextPosition.y + nodeHeight;
  const dragCenterY = nextPosition.y + nodeHeight / 2;

  const evaluateX = (diff: number, newX: number, guide: number) => {
    if (diff < bestXDiff && diff <= ALIGNMENT_SNAP_DISTANCE) {
      bestXDiff = diff;
      snappedX = newX;
      verticalGuide = guide;
    }
  };

  const evaluateY = (diff: number, newY: number, guide: number) => {
    if (diff < bestYDiff && diff <= ALIGNMENT_SNAP_DISTANCE) {
      bestYDiff = diff;
      snappedY = newY;
      horizontalGuide = guide;
    }
  };

  otherNodes.forEach((otherNode) => {
    const { width: otherWidth, height: otherHeight } =
      getNodeDimensions(otherNode);

    const otherLeft = otherNode.position.x;
    const otherRight = otherNode.position.x + otherWidth;
    const otherCenterX = otherLeft + otherWidth / 2;
    const otherTop = otherNode.position.y;
    const otherBottom = otherNode.position.y + otherHeight;
    const otherCenterY = otherTop + otherHeight / 2;

    evaluateX(Math.abs(dragLeft - otherLeft), otherLeft, otherLeft);
    evaluateX(
      Math.abs(dragRight - otherRight),
      otherRight - nodeWidth,
      otherRight,
    );
    evaluateX(
      Math.abs(dragCenterX - otherCenterX),
      otherCenterX - nodeWidth / 2,
      otherCenterX,
    );

    evaluateY(Math.abs(dragTop - otherTop), otherTop, otherTop);
    evaluateY(
      Math.abs(dragBottom - otherBottom),
      otherBottom - nodeHeight,
      otherBottom,
    );
    evaluateY(
      Math.abs(dragCenterY - otherCenterY),
      otherCenterY - nodeHeight / 2,
      otherCenterY,
    );
  });

  return {
    position: {
      x: snappedX,
      y: snappedY,
    },
    guides: {
      vertical: bestXDiff <= ALIGNMENT_SNAP_DISTANCE ? verticalGuide : null,
      horizontal: bestYDiff <= ALIGNMENT_SNAP_DISTANCE ? horizontalGuide : null,
    } as AlignmentLines,
  };
};

const getNewNodeId = () => {
  return uid(15);
};

const START_END_GAP = 200;

// a workflow always has a Start and an End node
const ensureStartEndNodes = (
  nodes: Node[],
  getCanvasCenter: () => XYPosition,
): Node[] => {
  const startNode = nodes.find((node) => node.type === NODE_TYPE.START_NODE);
  const endNode = nodes.find((node) => node.type === NODE_TYPE.END_NODE);

  if (startNode && endNode) {
    const isOverlapping =
      startNode.position.x === endNode.position.x &&
      startNode.position.y === endNode.position.y;
    if (!isOverlapping) {
      return nodes;
    }
    const { x, y } = endNode.position;
    return nodes.map((node) =>
      node.id === endNode.id
        ? { ...node, position: { x: x + START_END_GAP, y } }
        : node,
    );
  }

  const center = getCanvasCenter();
  const addedNodes: Node[] = [];
  if (!startNode) {
    addedNodes.push({
      id: getNewNodeId(),
      type: NODE_TYPE.START_NODE,
      data: {},
      position: { x: center.x - START_END_GAP / 2, y: center.y },
    });
  }
  if (!endNode) {
    addedNodes.push({
      id: getNewNodeId(),
      type: NODE_TYPE.END_NODE,
      data: {},
      position: { x: center.x + START_END_GAP / 2, y: center.y },
    });
  }
  return nodes.concat(addedNodes);
};

export {
  getVariableFromCampaign,
  edgeColorDarkMode,
  edgeColorLightMode,
  hasCycle,
  convertCamelCaseToVariable,
  getDragPosition,
  getLayoutedElements,
  getNodeDimensions,
  getNewNodeId,
  ensureStartEndNodes,
};
