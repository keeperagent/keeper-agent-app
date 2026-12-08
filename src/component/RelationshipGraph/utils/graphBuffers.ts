import { IGraphEdge } from "@/electron/type";
import {
  categoryColor,
  clusterColor,
  fadeTowardClusterEdge,
  hexToRgba,
} from "./color";
import { IClusterAssignment, ILayoutNode } from "./layout";

export type IGraphBuffers = {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  clusters: (number | undefined)[];
  categoryIndices: Record<string, number[]>;
  clusterPositions: (number | undefined)[];
  linkPairs: Float32Array;
  linkColors: Float32Array;
};

const MIN_DEGREE_FOR_FULL_DIM = 20;
const MIN_LINK_ALPHA_SCALE = 0.35;

export const buildGraphBuffers = (
  layoutNodes: ILayoutNode[],
  edges: IGraphEdge[],
  clusterAssignment: IClusterAssignment,
  isLightMode: boolean,
): IGraphBuffers => {
  const pointIndexById: Record<string, number> = {};
  layoutNodes.forEach((node, index) => {
    pointIndexById[node.id] = index;
  });

  const positions = new Float32Array(layoutNodes.length * 2);
  const colors = new Float32Array(layoutNodes.length * 4);
  const sizes = new Float32Array(layoutNodes.length);
  const clusters: (number | undefined)[] = [];
  const categoryIndices: Record<string, number[]> = {};

  layoutNodes.forEach((node, index) => {
    positions[index * 2] = node.x;
    positions[index * 2 + 1] = node.y;

    const nodeClusterIndex = clusterAssignment.indexByNodeId[node.id];
    let clusterDistanceRatio = 0;
    if (nodeClusterIndex !== undefined) {
      const clusterRadius = clusterAssignment.radiusByIndex[nodeClusterIndex];
      if (clusterRadius) {
        const [centerX, centerY] = clusterAssignment.centerByIndex[
          nodeClusterIndex
        ] || [node.x, node.y];
        clusterDistanceRatio =
          Math.hypot(node.x - centerX, node.y - centerY) / clusterRadius;
      }
    }
    const baseColorHex =
      nodeClusterIndex !== undefined
        ? clusterColor(nodeClusterIndex, clusterAssignment, isLightMode)
        : categoryColor(node.type, isLightMode);
    const [red, green, blue, alpha] = hexToRgba(
      fadeTowardClusterEdge(baseColorHex, clusterDistanceRatio),
      0.9,
    );
    colors[index * 4] = red;
    colors[index * 4 + 1] = green;
    colors[index * 4 + 2] = blue;
    colors[index * 4 + 3] = alpha;

    sizes[index] = 3 + Math.min(node.degree, 10) * 0.8;
    clusters.push(nodeClusterIndex);

    if (!categoryIndices[node.type]) {
      categoryIndices[node.type] = [];
    }
    categoryIndices[node.type].push(index);
  });

  const clusterPositions: (number | undefined)[] = [];
  clusterAssignment.centerByIndex.forEach(([centerX, centerY]) => {
    clusterPositions.push(centerX, centerY);
  });

  const degreeByNodeId: Record<string, number> = {};
  layoutNodes.forEach((node) => {
    degreeByNodeId[node.id] = node.degree;
  });

  const linkPairs: number[] = [];
  const linkColorValues: number[] = [];
  edges.forEach((edge) => {
    const sourceIndex = pointIndexById[edge.source];
    const targetIndex = pointIndexById[edge.target];
    if (sourceIndex === undefined || targetIndex === undefined) {
      return;
    }
    linkPairs.push(sourceIndex, targetIndex);

    const maxDegree = Math.max(
      degreeByNodeId[edge.source] || 0,
      degreeByNodeId[edge.target] || 0,
    );
    const dimAmount = Math.min(1, maxDegree / MIN_DEGREE_FOR_FULL_DIM);
    const alphaScale = 1 - dimAmount * (1 - MIN_LINK_ALPHA_SCALE);
    linkColorValues.push(1, 1, 1, alphaScale);
  });

  return {
    positions,
    colors,
    sizes,
    clusters,
    categoryIndices,
    clusterPositions,
    linkPairs: new Float32Array(linkPairs),
    linkColors: new Float32Array(linkColorValues),
  };
};
