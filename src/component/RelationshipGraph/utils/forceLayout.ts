import { IGraphEdge, IGraphNode } from "@/electron/type";
import { IClusterAssignment, ILayoutNode } from "./layout";
import { hashGaussian, hashUnit } from "./random";

// Members are scattered around their hub like a small galaxy

const MEMBER_SPACING = 9;
const MEMBER_CENTER_OFFSET = 4; // keeps the disc center free for the hub point
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const SINGLE_NODE_RADIUS = 14;
const SPACE_SIZE = 4096;
const SPACE_FILL_RATIO = 0.8;
const LINK_GAP = 80;
const COLLISION_PADDING = 30;
const ITERATION_COUNT = 400;
const REPULSION_STRENGTH = 250;
const LINK_STRENGTH = 0.08;
const GRAVITY_STRENGTH = 0.02;
const LOOSE_NODE_GRAVITY_BOOST = 4;
const VELOCITY_DECAY = 0.6;
const INITIAL_SPIRAL_STEP = 120;

type ISkeletonNode = {
  id: string;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  radius: number;
  mass: number;
};

type ISkeletonLink = { sourceIndex: number; targetIndex: number };

const GALAXY_SPREAD = 1.8;
const SPIRAL_MIN_MEMBERS = 24;
const SPIRAL_ARM_COUNT = 2;
const SPIRAL_TWIST = 3.2;
const ARM_SCATTER_CORE = 0.9;
const ARM_SCATTER_EDGE = 0.3;
const RADIAL_SCATTER = 0.12;
const CORE_DENSITY_EXPONENT = 1.4;

const galaxyRadius = (memberCount: number): number =>
  MEMBER_SPACING *
  Math.sqrt(memberCount + MEMBER_CENTER_OFFSET) *
  GALAXY_SPREAD;

const galaxyMemberOffset = (
  memberId: string,
  memberIndex: number,
  memberCount: number,
  hubRotation: number,
): [number, number] => {
  const radius = galaxyRadius(memberCount);
  const coreGap = MEMBER_SPACING * 1.5;
  const rank = (memberIndex + 0.5) / memberCount;
  const radiusRatio = Math.pow(rank, CORE_DENSITY_EXPONENT);
  const radialJitter = 1 + hashGaussian(memberId, 1) * RADIAL_SCATTER;
  const distance = coreGap + (radius - coreGap) * radiusRatio * radialJitter;

  let angle = 0;
  if (memberCount < SPIRAL_MIN_MEMBERS) {
    angle = hashUnit(memberId, 2) * Math.PI * 2;
  } else {
    const armIndex = memberIndex % SPIRAL_ARM_COUNT;
    const armAngle = (armIndex / SPIRAL_ARM_COUNT) * Math.PI * 2;
    const scatter =
      ARM_SCATTER_EDGE +
      (ARM_SCATTER_CORE - ARM_SCATTER_EDGE) * (1 - radiusRatio);
    angle =
      hubRotation +
      armAngle +
      radiusRatio * SPIRAL_TWIST +
      hashGaussian(memberId, 3) * scatter;
  }
  return [Math.cos(angle) * distance, Math.sin(angle) * distance];
};

export const buildHubIdByMemberId = (
  nodes: IGraphNode[],
  edges: IGraphEdge[],
): Record<string, string> => {
  const nodeIds = new Set(nodes.map((node) => node.id));
  const hubIdByMemberId: Record<string, string> = {};
  edges.forEach((edge) => {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      return;
    }
    if (edge.type === "MEMBER_OF") {
      hubIdByMemberId[edge.source] = edge.target;
    }
    if (edge.type === "EXECUTES_TASK") {
      hubIdByMemberId[edge.target] = edge.source;
    }
  });
  return hubIdByMemberId;
};

const buildSkeletonLinks = (
  edges: IGraphEdge[],
  hubIdByMemberId: Record<string, string>,
  indexBySkeletonId: Record<string, number>,
): ISkeletonLink[] => {
  const linkKeys = new Set<string>();
  const links: ISkeletonLink[] = [];
  edges.forEach((edge) => {
    const sourceId = hubIdByMemberId[edge.source] || edge.source;
    const targetId = hubIdByMemberId[edge.target] || edge.target;
    const sourceIndex = indexBySkeletonId[sourceId];
    const targetIndex = indexBySkeletonId[targetId];
    if (
      sourceIndex === undefined ||
      targetIndex === undefined ||
      sourceIndex === targetIndex
    ) {
      return;
    }
    const linkKey =
      sourceIndex < targetIndex
        ? `${sourceIndex}:${targetIndex}`
        : `${targetIndex}:${sourceIndex}`;
    if (linkKeys.has(linkKey)) {
      return;
    }
    linkKeys.add(linkKey);
    links.push({ sourceIndex, targetIndex });
  });
  return links;
};

const runSkeletonForceLayout = (
  skeletonNodes: ISkeletonNode[],
  links: ISkeletonLink[],
  aspectRatio: number,
) => {
  const nodeCount = skeletonNodes.length;
  const gravityX = GRAVITY_STRENGTH;
  const gravityY = GRAVITY_STRENGTH * Math.max(1, Math.pow(aspectRatio, 1.5));

  const linkCountByIndex: number[] = skeletonNodes.map(() => 0);
  links.forEach(({ sourceIndex, targetIndex }) => {
    linkCountByIndex[sourceIndex] += 1;
    linkCountByIndex[targetIndex] += 1;
  });
  const gravityBoostByIndex = linkCountByIndex.map(
    (linkCount) => 1 + LOOSE_NODE_GRAVITY_BOOST / (1 + linkCount),
  );

  for (let iteration = 0; iteration < ITERATION_COUNT; iteration += 1) {
    const alpha = 1 - iteration / ITERATION_COUNT;

    for (let firstIndex = 0; firstIndex < nodeCount; firstIndex += 1) {
      const firstNode = skeletonNodes[firstIndex];
      for (
        let secondIndex = firstIndex + 1;
        secondIndex < nodeCount;
        secondIndex += 1
      ) {
        const secondNode = skeletonNodes[secondIndex];
        const deltaX = secondNode.x - firstNode.x;
        const deltaY = secondNode.y - firstNode.y;
        const distanceSquared = Math.max(deltaX * deltaX + deltaY * deltaY, 1);
        const distance = Math.sqrt(distanceSquared);
        const sizeFactor =
          (1 + firstNode.radius / 50) * (1 + secondNode.radius / 50);
        const force = (REPULSION_STRENGTH * sizeFactor * alpha) / distance;
        const forceX = (deltaX / distance) * force;
        const forceY = (deltaY / distance) * force;
        firstNode.velocityX -= forceX / firstNode.mass;
        firstNode.velocityY -= forceY / firstNode.mass;
        secondNode.velocityX += forceX / secondNode.mass;
        secondNode.velocityY += forceY / secondNode.mass;
      }
    }

    links.forEach(({ sourceIndex, targetIndex }) => {
      const sourceNode = skeletonNodes[sourceIndex];
      const targetNode = skeletonNodes[targetIndex];
      const deltaX = targetNode.x - sourceNode.x;
      const deltaY = targetNode.y - sourceNode.y;
      const distance = Math.max(Math.hypot(deltaX, deltaY), 1);
      const targetDistance = sourceNode.radius + targetNode.radius + LINK_GAP;
      const force = (distance - targetDistance) * LINK_STRENGTH * alpha;
      const forceX = (deltaX / distance) * force;
      const forceY = (deltaY / distance) * force;
      // the lighter end does most of the moving
      const totalMass = sourceNode.mass + targetNode.mass;
      const sourceShare = targetNode.mass / totalMass;
      const targetShare = sourceNode.mass / totalMass;
      sourceNode.velocityX += forceX * sourceShare;
      sourceNode.velocityY += forceY * sourceShare;
      targetNode.velocityX -= forceX * targetShare;
      targetNode.velocityY -= forceY * targetShare;
    });

    skeletonNodes.forEach((node, nodeIndex) => {
      const gravityBoost = gravityBoostByIndex[nodeIndex];
      node.velocityX -= node.x * gravityX * gravityBoost * alpha;
      node.velocityY -= node.y * gravityY * gravityBoost * alpha;
      node.x += node.velocityX;
      node.y += node.velocityY;
      node.velocityX *= VELOCITY_DECAY;
      node.velocityY *= VELOCITY_DECAY;
    });

    resolveCollisions(skeletonNodes);
  }
};

const skeletonNodeMass = (radius: number): number =>
  Math.max(1, radius / SINGLE_NODE_RADIUS);

const resolveCollisions = (skeletonNodes: ISkeletonNode[]) => {
  const nodeCount = skeletonNodes.length;
  for (let firstIndex = 0; firstIndex < nodeCount; firstIndex += 1) {
    const firstNode = skeletonNodes[firstIndex];
    for (
      let secondIndex = firstIndex + 1;
      secondIndex < nodeCount;
      secondIndex += 1
    ) {
      const secondNode = skeletonNodes[secondIndex];
      let deltaX = secondNode.x - firstNode.x;
      let deltaY = secondNode.y - firstNode.y;
      let distance = Math.hypot(deltaX, deltaY);
      const minDistance =
        firstNode.radius + secondNode.radius + COLLISION_PADDING;
      if (distance >= minDistance) {
        continue;
      }
      if (distance === 0) {
        deltaX = 1;
        deltaY = 0;
        distance = 1;
      }
      const overlap = minDistance - distance;
      const pushX = (deltaX / distance) * overlap;
      const pushY = (deltaY / distance) * overlap;
      const totalMass = firstNode.mass + secondNode.mass;
      const firstShare = secondNode.mass / totalMass;
      const secondShare = firstNode.mass / totalMass;
      firstNode.x -= pushX * firstShare;
      firstNode.y -= pushY * firstShare;
      secondNode.x += pushX * secondShare;
      secondNode.y += pushY * secondShare;
    }
  }
};

const syncClusterGeometry = (
  clusterAssignment: IClusterAssignment,
  layoutNodes: ILayoutNode[],
): IClusterAssignment => {
  const pointsByClusterIndex: Record<number, ILayoutNode[]> = {};
  layoutNodes.forEach((node) => {
    const clusterIndex = clusterAssignment.indexByNodeId[node.id];
    if (clusterIndex === undefined) {
      return;
    }
    if (!pointsByClusterIndex[clusterIndex]) {
      pointsByClusterIndex[clusterIndex] = [];
    }
    pointsByClusterIndex[clusterIndex].push(node);
  });

  const centerByIndex = [...clusterAssignment.centerByIndex];
  const radiusByIndex: Record<number, number> = {};
  Object.keys(pointsByClusterIndex).forEach((key) => {
    const clusterIndex = Number(key);
    const clusterPoints = pointsByClusterIndex[clusterIndex];
    let sumX = 0;
    let sumY = 0;
    clusterPoints.forEach((node) => {
      sumX += node.x;
      sumY += node.y;
    });
    const centerX = sumX / clusterPoints.length;
    const centerY = sumY / clusterPoints.length;
    let maxDistance = 0;
    clusterPoints.forEach((node) => {
      maxDistance = Math.max(
        maxDistance,
        Math.hypot(node.x - centerX, node.y - centerY),
      );
    });
    centerByIndex[clusterIndex] = [centerX, centerY];
    if (maxDistance > 0) {
      radiusByIndex[clusterIndex] = maxDistance;
    }
  });

  return { ...clusterAssignment, centerByIndex, radiusByIndex };
};

export const computeGraphLayout = (
  nodes: IGraphNode[],
  edges: IGraphEdge[],
  clusterAssignment: IClusterAssignment,
  aspectRatio: number,
): {
  layoutNodes: ILayoutNode[];
  clusterAssignment: IClusterAssignment;
  memberIdSet: Set<string>;
} => {
  const degreeByNodeId: Record<string, number> = {};
  edges.forEach((edge) => {
    degreeByNodeId[edge.source] = (degreeByNodeId[edge.source] || 0) + 1;
    degreeByNodeId[edge.target] = (degreeByNodeId[edge.target] || 0) + 1;
  });

  const hubIdByMemberId = buildHubIdByMemberId(nodes, edges);
  const memberIdsByHubId: Record<string, string[]> = {};
  Object.keys(hubIdByMemberId).forEach((memberId) => {
    const hubId = hubIdByMemberId[memberId];
    if (!memberIdsByHubId[hubId]) {
      memberIdsByHubId[hubId] = [];
    }
    memberIdsByHubId[hubId].push(memberId);
  });

  const skeletonSourceNodes = nodes
    .filter((node) => !hubIdByMemberId[node.id])
    .sort((nodeA, nodeB) => {
      const memberCountDifference =
        (memberIdsByHubId[nodeB.id]?.length || 0) -
        (memberIdsByHubId[nodeA.id]?.length || 0);
      if (memberCountDifference !== 0) {
        return memberCountDifference;
      }
      const degreeDifference =
        (degreeByNodeId[nodeB.id] || 0) - (degreeByNodeId[nodeA.id] || 0);
      if (degreeDifference !== 0) {
        return degreeDifference;
      }
      return nodeA.id.localeCompare(nodeB.id);
    });

  const indexBySkeletonId: Record<string, number> = {};
  const skeletonNodes: ISkeletonNode[] = skeletonSourceNodes.map(
    (node, index) => {
      indexBySkeletonId[node.id] = index;
      const memberCount = memberIdsByHubId[node.id]?.length || 0;
      let radius = SINGLE_NODE_RADIUS;
      if (memberCount > 0) {
        radius =
          galaxyRadius(memberCount) * (1 + RADIAL_SCATTER * 2) +
          SINGLE_NODE_RADIUS;
      }
      const spiralDistance = INITIAL_SPIRAL_STEP * Math.sqrt(index);
      return {
        id: node.id,
        x: Math.cos(index * GOLDEN_ANGLE) * spiralDistance * aspectRatio,
        y: Math.sin(index * GOLDEN_ANGLE) * spiralDistance,
        velocityX: 0,
        velocityY: 0,
        radius,
        mass: skeletonNodeMass(radius),
      };
    },
  );

  const links = buildSkeletonLinks(edges, hubIdByMemberId, indexBySkeletonId);
  runSkeletonForceLayout(skeletonNodes, links, aspectRatio);

  const positionById: Record<string, [number, number]> = {};
  skeletonNodes.forEach((hubNode, skeletonIndex) => {
    positionById[hubNode.id] = [hubNode.x, hubNode.y];
    const memberIds = memberIdsByHubId[hubNode.id];
    if (!memberIds) {
      return;
    }

    const hubRotation = skeletonIndex * GOLDEN_ANGLE;
    [...memberIds].sort().forEach((memberId, memberIndex) => {
      const [offsetX, offsetY] = galaxyMemberOffset(
        memberId,
        memberIndex,
        memberIds.length,
        hubRotation,
      );
      positionById[memberId] = [hubNode.x + offsetX, hubNode.y + offsetY];
    });
  });

  const { toSpace } = buildSpaceMapping(Object.values(positionById));
  const layoutNodes: ILayoutNode[] = nodes.map((node) => {
    const [x, y] = toSpace(positionById[node.id] || [0, 0]);
    return { ...node, x, y, degree: degreeByNodeId[node.id] || 0 };
  });

  return {
    layoutNodes,
    clusterAssignment: syncClusterGeometry(clusterAssignment, layoutNodes),
    memberIdSet: new Set(Object.keys(hubIdByMemberId)),
  };
};

const buildSpaceMapping = (
  positions: [number, number][],
): {
  toSpace: (position: [number, number]) => [number, number];
} => {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  positions.forEach(([x, y]) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  });
  if (!Number.isFinite(minX)) {
    return {
      toSpace: () => [SPACE_SIZE / 2, SPACE_SIZE / 2],
    };
  }
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const layoutExtent = Math.max(maxX - minX, maxY - minY, 1);
  const layoutToSpaceScale = (SPACE_SIZE * SPACE_FILL_RATIO) / layoutExtent;
  return {
    toSpace: ([x, y]) => [
      SPACE_SIZE / 2 + (x - centerX) * layoutToSpaceScale,
      SPACE_SIZE / 2 + (y - centerY) * layoutToSpaceScale,
    ],
  };
};
