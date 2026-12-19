import { Graph } from "@cosmos.gl/graph";
import { ILayoutNode } from "./layout";
import { displayLabel } from "./graphNode";

type IRect = { left: number; top: number; right: number; bottom: number };

const LABEL_GAP = 4;
const GRID_CELL_SIZE = 200;

const forEachTouchedCell = (rect: IRect, visit: (key: string) => void) => {
  const minCellX = Math.floor(rect.left / GRID_CELL_SIZE);
  const maxCellX = Math.floor(rect.right / GRID_CELL_SIZE);
  const minCellY = Math.floor(rect.top / GRID_CELL_SIZE);
  const maxCellY = Math.floor(rect.bottom / GRID_CELL_SIZE);
  for (let cellX = minCellX; cellX <= maxCellX; cellX += 1) {
    for (let cellY = minCellY; cellY <= maxCellY; cellY += 1) {
      visit(`${cellX}:${cellY}`);
    }
  }
};

const LABEL_POINT_GAP = 4;

export const syncLabelPositions = (
  graph: Graph,
  layoutNodes: ILayoutNode[],
  labelElementRefs: Record<string, HTMLDivElement | null>,
  selectedNodeId: string | null,
  pointSizes: Float32Array | null,
  pointSizeScale: number,
) => {
  const positionsByIndex = graph.getTrackedPointPositionsMap({
    nonBlocking: true,
  });

  const candidates: {
    node: ILayoutNode;
    screenX: number;
    screenY: number;
    pointRadius: number;
  }[] = [];
  layoutNodes.forEach((node, index) => {
    const labelElement = labelElementRefs[node.id];
    if (!labelElement) {
      return;
    }
    const spacePosition = positionsByIndex.get(index);
    if (!spacePosition) {
      labelElement.style.display = "none";
      return;
    }
    const [screenX, screenY] = graph.spaceToScreenPosition(spacePosition);
    if (!Number.isFinite(screenX) || !Number.isFinite(screenY)) {
      labelElement.style.display = "none";
      return;
    }
    const pointRadius = ((pointSizes?.[index] || 0) * pointSizeScale) / 2;
    candidates.push({ node, screenX, screenY, pointRadius });
  });

  candidates.sort((nodeA, nodeB) => {
    if (nodeA.node.id === selectedNodeId) {
      return -1;
    }
    if (nodeB.node.id === selectedNodeId) {
      return 1;
    }
    return nodeB.node.degree - nodeA.node.degree;
  });

  const placedRectsByCell = new Map<string, IRect[]>();

  candidates.forEach(({ node, screenX, screenY, pointRadius }) => {
    const labelElement = labelElementRefs[node.id];
    if (!labelElement) {
      return;
    }

    const labelText = displayLabel(node);
    const estimatedWidth = labelText.length * 6.6 + 14;
    const estimatedHeight = 18;
    const labelOffsetX = pointRadius + LABEL_POINT_GAP;
    const left = screenX + labelOffsetX;
    const top = screenY - 6;
    const rect: IRect = {
      left,
      top,
      right: left + estimatedWidth,
      bottom: top + estimatedHeight,
    };

    let overlapsPlacedLabel = false;
    forEachTouchedCell(rect, (key) => {
      if (overlapsPlacedLabel) {
        return;
      }
      const bucket = placedRectsByCell.get(key);
      if (!bucket) {
        return;
      }
      if (
        bucket.some(
          (placedRect) =>
            rect.left < placedRect.right + LABEL_GAP &&
            rect.right + LABEL_GAP > placedRect.left &&
            rect.top < placedRect.bottom + LABEL_GAP &&
            rect.bottom + LABEL_GAP > placedRect.top,
        )
      ) {
        overlapsPlacedLabel = true;
      }
    });

    if (overlapsPlacedLabel) {
      labelElement.style.display = "none";
      return;
    }

    forEachTouchedCell(rect, (key) => {
      const bucket = placedRectsByCell.get(key);
      if (bucket) {
        bucket.push(rect);
      } else {
        placedRectsByCell.set(key, [rect]);
      }
    });
    labelElement.style.display = "";
    labelElement.style.transform = `translate(${left}px, ${top}px)`;
  });
};
