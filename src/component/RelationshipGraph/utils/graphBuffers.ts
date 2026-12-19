import { IGraphEdge } from "@/electron/type";
import {
  categoryColor,
  clusterColor,
  fadeTowardClusterEdge,
  hexToRgba,
} from "./color";
import { IClusterAssignment, ILayoutNode } from "./layout";
import { hashUnit } from "./random";

export type IGraphBuffers = {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  clusters: (number | undefined)[];
  categoryIndices: Record<string, number[]>;
  clusterPositions: (number | undefined)[];
  linkPairs: Float32Array;
  linkColorsAtRest: Float32Array;
};

const MEMBER_LINK_REST_ALPHA = 0.3;
const LINK_REST_ALPHA = 2;
const MEMBER_LINK_REST_ALPHA_LIGHT = 0.4;
const LINK_REST_ALPHA_LIGHT = 2;

const MEMBER_MIN_SIZE = 3;
const MEMBER_SIZE_JITTER = 2;
const MEMBER_CORE_SIZE_BONUS = 1;
const HUB_MIN_SIZE = 7;
const HUB_SIZE_PER_LINK = 0.9;
const CORE_GLOW_RGB: [number, number, number] = [1, 0.93, 0.8];
const CORE_GLOW_STRENGTH = 0.55;
const CORE_INK_STRENGTH = 0.25;
const MEMBER_EDGE_ALPHA = 0.45;
const MEMBER_EDGE_ALPHA_LIGHT = 0.75;
const MEMBER_ALPHA_JITTER = 0.3;

const memberColor = (
  baseRgba: [number, number, number, number],
  memberId: string,
  distanceRatio: number,
  isLightMode: boolean,
): [number, number, number, number] => {
  const clampedRatio = Math.min(1, Math.max(0, distanceRatio));
  let [red, green, blue] = baseRgba;
  const coreness = Math.pow(1 - clampedRatio, 2);
  let edgeAlphaFloor = MEMBER_EDGE_ALPHA;
  if (isLightMode) {
    const inkScale = 1 - coreness * CORE_INK_STRENGTH;
    red *= inkScale;
    green *= inkScale;
    blue *= inkScale;
    edgeAlphaFloor = MEMBER_EDGE_ALPHA_LIGHT;
  } else {
    const glow = coreness * CORE_GLOW_STRENGTH;
    red += (CORE_GLOW_RGB[0] - red) * glow;
    green += (CORE_GLOW_RGB[1] - green) * glow;
    blue += (CORE_GLOW_RGB[2] - blue) * glow;
  }
  const edgeAlpha = 1 - clampedRatio * (1 - edgeAlphaFloor);
  const alphaJitter = 1 - hashUnit(memberId, 11) * MEMBER_ALPHA_JITTER;
  return [red, green, blue, baseRgba[3] * edgeAlpha * alphaJitter];
};

export const buildGraphBuffers = (
  layoutNodes: ILayoutNode[],
  edges: IGraphEdge[],
  clusterAssignment: IClusterAssignment,
  memberIdSet: Set<string>,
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
    let rgba = hexToRgba(
      fadeTowardClusterEdge(baseColorHex, clusterDistanceRatio, isLightMode),
      0.9,
    );
    const isMember = memberIdSet.has(node.id);
    if (isMember) {
      rgba = memberColor(rgba, node.id, clusterDistanceRatio, isLightMode);
    }
    colors[index * 4] = rgba[0];
    colors[index * 4 + 1] = rgba[1];
    colors[index * 4 + 2] = rgba[2];
    colors[index * 4 + 3] = rgba[3];

    if (isMember) {
      const coreness = 1 - Math.min(1, clusterDistanceRatio);
      sizes[index] =
        MEMBER_MIN_SIZE +
        hashUnit(node.id, 13) * MEMBER_SIZE_JITTER +
        coreness * MEMBER_CORE_SIZE_BONUS;
    } else {
      sizes[index] =
        HUB_MIN_SIZE + Math.min(node.degree, 10) * HUB_SIZE_PER_LINK;
    }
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

  const linkPairs: number[] = [];
  const linkColorAtRestValues: number[] = [];
  let memberLinkRestAlpha = MEMBER_LINK_REST_ALPHA;
  let linkRestAlpha = LINK_REST_ALPHA;
  if (isLightMode) {
    memberLinkRestAlpha = MEMBER_LINK_REST_ALPHA_LIGHT;
    linkRestAlpha = LINK_REST_ALPHA_LIGHT;
  }
  edges.forEach((edge) => {
    const sourceIndex = pointIndexById[edge.source];
    const targetIndex = pointIndexById[edge.target];
    if (sourceIndex === undefined || targetIndex === undefined) {
      return;
    }
    linkPairs.push(sourceIndex, targetIndex);

    const isMemberLink =
      memberIdSet.has(edge.source) || memberIdSet.has(edge.target);
    let restAlpha = linkRestAlpha;
    if (isMemberLink) {
      restAlpha = memberLinkRestAlpha;
    }
    linkColorAtRestValues.push(1, 1, 1, restAlpha);
  });

  return {
    positions,
    colors,
    sizes,
    clusters,
    categoryIndices,
    clusterPositions,
    linkPairs: new Float32Array(linkPairs),
    linkColorsAtRest: new Float32Array(linkColorAtRestValues),
  };
};
