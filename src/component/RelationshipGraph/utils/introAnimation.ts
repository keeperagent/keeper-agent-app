import { hashGaussian, hashUnit } from "./random";
import { ILayoutNode } from "./layout";

export const INTRO_DURATION_MS = 2400;
const MAX_START_DELAY = 0.3;
const MEMBER_START_RADIUS_SCALE = 1.5;
const MEMBER_START_ANGLE_OFFSET = 1.1;
const MEMBER_START_ANGLE_JITTER = 0.6;
const SKELETON_START_SPREAD = 1.12;
const SKELETON_START_JITTER = 90;
const SPRING_DAMPING = 4;
const SPRING_FREQUENCY = 5;

type IIntroPoint = {
  delay: number;
  hubIndex: number;
  startRadius: number;
  startAngle: number;
  finalRadius: number;
  finalAngle: number;
  startX: number;
  startY: number;
};

export type IIntroModel = {
  points: IIntroPoint[];
  finalPositions: Float32Array;
};

const springProgress = (localProgress: number): number => {
  if (localProgress <= 0) {
    return 0;
  }
  if (localProgress >= 1) {
    return 1;
  }
  return (
    1 -
    Math.exp(-SPRING_DAMPING * localProgress) *
      Math.cos(SPRING_FREQUENCY * localProgress)
  );
};

export const buildIntroModel = (
  layoutNodes: ILayoutNode[],
  finalPositions: Float32Array,
  hubIdByMemberId: Record<string, string>,
  animatedIndices?: Set<number>,
): IIntroModel => {
  const indexById: Record<string, number> = {};
  layoutNodes.forEach((node, index) => {
    indexById[node.id] = index;
  });

  let centerX = 0;
  let centerY = 0;
  layoutNodes.forEach((_, index) => {
    centerX += finalPositions[index * 2];
    centerY += finalPositions[index * 2 + 1];
  });
  centerX /= Math.max(1, layoutNodes.length);
  centerY /= Math.max(1, layoutNodes.length);

  const points: IIntroPoint[] = layoutNodes.map((node, index) => {
    const finalX = finalPositions[index * 2];
    const finalY = finalPositions[index * 2 + 1];
    const delay = hashUnit(node.id, 21) * MAX_START_DELAY;
    const isAnimated = !animatedIndices || animatedIndices.has(index);
    const hubId = hubIdByMemberId[node.id];
    const hubIndex = hubId === undefined ? -1 : indexById[hubId];

    if (hubIndex !== undefined && hubIndex >= 0) {
      const offsetX = finalX - finalPositions[hubIndex * 2];
      const offsetY = finalY - finalPositions[hubIndex * 2 + 1];
      const finalRadius = Math.hypot(offsetX, offsetY);
      const finalAngle = Math.atan2(offsetY, offsetX);
      if (!isAnimated) {
        return {
          delay,
          hubIndex,
          finalRadius,
          finalAngle,
          startRadius: finalRadius,
          startAngle: finalAngle,
          startX: 0,
          startY: 0,
        };
      }

      return {
        delay,
        hubIndex,
        finalRadius,
        finalAngle,
        startRadius: finalRadius * MEMBER_START_RADIUS_SCALE,
        startAngle:
          finalAngle -
          MEMBER_START_ANGLE_OFFSET -
          hashUnit(node.id, 22) * MEMBER_START_ANGLE_JITTER,
        startX: 0,
        startY: 0,
      };
    }

    if (!isAnimated) {
      return {
        delay,
        hubIndex: -1,
        finalRadius: 0,
        finalAngle: 0,
        startRadius: 0,
        startAngle: 0,
        startX: finalX,
        startY: finalY,
      };
    }

    return {
      delay,
      hubIndex: -1,
      finalRadius: 0,
      finalAngle: 0,
      startRadius: 0,
      startAngle: 0,
      startX:
        centerX +
        (finalX - centerX) * SKELETON_START_SPREAD +
        hashGaussian(node.id, 23) * SKELETON_START_JITTER,
      startY:
        centerY +
        (finalY - centerY) * SKELETON_START_SPREAD +
        hashGaussian(node.id, 24) * SKELETON_START_JITTER,
    };
  });

  return { points, finalPositions };
};

export const writeIntroFrame = (
  model: IIntroModel,
  progress: number,
  outPositions: Float32Array,
) => {
  const { points, finalPositions } = model;
  if (progress >= 1) {
    outPositions.set(finalPositions);
    return;
  }

  const easedByIndex = points.map((point) =>
    springProgress((progress - point.delay) / (1 - point.delay)),
  );

  points.forEach((point, index) => {
    if (point.hubIndex >= 0) {
      return;
    }
    const eased = easedByIndex[index];
    outPositions[index * 2] =
      point.startX + (finalPositions[index * 2] - point.startX) * eased;
    outPositions[index * 2 + 1] =
      point.startY + (finalPositions[index * 2 + 1] - point.startY) * eased;
  });

  points.forEach((point, index) => {
    if (point.hubIndex < 0) {
      return;
    }
    const eased = easedByIndex[index];
    const radius =
      point.startRadius + (point.finalRadius - point.startRadius) * eased;
    const angle =
      point.startAngle + (point.finalAngle - point.startAngle) * eased;
    outPositions[index * 2] =
      outPositions[point.hubIndex * 2] + Math.cos(angle) * radius;
    outPositions[index * 2 + 1] =
      outPositions[point.hubIndex * 2 + 1] + Math.sin(angle) * radius;
  });
};
