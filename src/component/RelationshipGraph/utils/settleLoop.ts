import { Graph } from "@cosmos.gl/graph";
import { HUB_FOOTPRINT_RADIUS, IClusterAssignment, ILayoutNode } from "./layout";

const MAX_FREE_NODE_DRIFT_MULTIPLIER = 1.4;
const SETTLE_INTERVAL_MS = 350;
const SETTLE_LOOP_MAX_DURATION_MS = 90000;

type IParams = {
  graphRef: { current: Graph | null };
  layoutNodes: ILayoutNode[];
  clusterAssignment: IClusterAssignment;
  sizes: Float32Array;
  isUserRecentlyInControlOfCamera: () => boolean;
};

// Periodically re-fits the camera and rescales point sizes to stay
// zoom-stable while the simulation keeps drifting, and once it naturally
// stops, nudges any node left outside the main cluster mass back within a
// reasonable radius (the `simulationCluster` force never fully collapses
// free-floating nodes, so without this they can drift arbitrarily far away).
// Returns the interval id so the caller can clear it on unmount/re-run.
export const startSettleLoop = ({
  graphRef,
  layoutNodes,
  clusterAssignment,
  sizes,
  isUserRecentlyInControlOfCamera,
}: IParams): ReturnType<typeof setInterval> => {
  let hasAppliedFreeNodeDriftCorrection = false;
  const settleStartedAt = Date.now();

  const intervalId = setInterval(() => {
    if (Date.now() - settleStartedAt > SETTLE_LOOP_MAX_DURATION_MS) {
      clearInterval(intervalId);
      return;
    }
    if (isUserRecentlyInControlOfCamera()) {
      return;
    }
    graphRef.current?.fitView(300, 0.1);

    const fitZoomLevel = graphRef.current?.getZoomLevel();
    if (fitZoomLevel) {
      const calibratedSizes = new Float32Array(sizes.length);
      for (let index = 0; index < sizes.length; index += 1) {
        calibratedSizes[index] = sizes[index] / fitZoomLevel;
      }
      graphRef.current?.setPointSizes(calibratedSizes);
      graphRef.current?.render(undefined, 0);
    }

    if (
      hasAppliedFreeNodeDriftCorrection ||
      !graphRef.current ||
      graphRef.current.isSimulationRunning
    ) {
      return;
    }
    hasAppliedFreeNodeDriftCorrection = true;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    clusterAssignment.centerByIndex.forEach(
      ([centerX, centerY], clusterIndex) => {
        const radius =
          clusterAssignment.radiusByIndex[clusterIndex] ||
          HUB_FOOTPRINT_RADIUS;
        minX = Math.min(minX, centerX - radius);
        maxX = Math.max(maxX, centerX + radius);
        minY = Math.min(minY, centerY - radius);
        maxY = Math.max(maxY, centerY + radius);
      },
    );

    if (
      !Number.isFinite(minX) ||
      !Number.isFinite(maxX) ||
      !Number.isFinite(minY) ||
      !Number.isFinite(maxY)
    ) {
      return;
    }

    const mainMassCenterX = (minX + maxX) / 2;
    const mainMassCenterY = (minY + maxY) / 2;
    const mainMassRadius = Math.max(maxX - minX, maxY - minY) / 2;
    const maxDriftRadius = mainMassRadius * MAX_FREE_NODE_DRIFT_MULTIPLIER;

    const positionsByIndex = graphRef.current.getTrackedPointPositionsMap({
      nonBlocking: false,
    });
    const correctedIndices: number[] = [];
    const correctedPositions: number[] = [];

    layoutNodes.forEach((node, index) => {
      if (clusterAssignment.indexByNodeId[node.id] !== undefined) {
        return;
      }
      const livePosition = positionsByIndex.get(index);
      const [x, y] = livePosition || [node.x, node.y];
      const dx = x - mainMassCenterX;
      const dy = y - mainMassCenterY;
      const distance = Math.hypot(dx, dy);
      if (distance <= maxDriftRadius || distance === 0) {
        return;
      }
      const scale = maxDriftRadius / distance;
      correctedIndices.push(index);
      correctedPositions.push(
        mainMassCenterX + dx * scale,
        mainMassCenterY + dy * scale,
      );
    });

    if (correctedIndices.length === 0) {
      return;
    }
    graphRef.current.setPointPositionsByIndices(
      correctedIndices,
      correctedPositions,
    );
    graphRef.current.setPinnedPoints(correctedIndices);
    graphRef.current.render(undefined, 0);
    if (!isUserRecentlyInControlOfCamera()) {
      graphRef.current.fitView(300, 0.1);
    }
  }, SETTLE_INTERVAL_MS);

  return intervalId;
};
