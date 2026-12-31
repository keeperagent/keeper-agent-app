import type { Node, Viewport } from "@xyflow/react";

const VIEW_MARGIN = 24;
const MIN_ZOOM = 0.5;
const SAME_POSITION = 1;
const SAME_ZOOM = 0.01;

type CanvasSize = { width: number; height: number };

export const checkSameView = (first: Viewport, second: Viewport): boolean =>
  Math.abs(first.x - second.x) < SAME_POSITION &&
  Math.abs(first.y - second.y) < SAME_POSITION &&
  Math.abs(first.zoom - second.zoom) < SAME_ZOOM;

const getSeenArea = (nodes: Node[], view: Viewport, canvas: CanvasSize) => {
  const listSeen = nodes
    .map((node) => {
      const left = node.position.x * view.zoom + view.x;
      const top = node.position.y * view.zoom + view.y;
      return {
        left,
        top,
        right: left + (node.measured?.width || 0) * view.zoom,
        bottom: top + (node.measured?.height || 0) * view.zoom,
      };
    })
    .filter(
      (box) =>
        box.right > 0 &&
        box.left < canvas.width &&
        box.bottom > 0 &&
        box.top < canvas.height,
    );
  if (listSeen.length === 0) {
    return null;
  }

  return {
    left: Math.max(0, Math.min(...listSeen.map((box) => box.left))),
    right: Math.min(
      canvas.width,
      Math.max(...listSeen.map((box) => box.right)),
    ),
    top: Math.max(0, Math.min(...listSeen.map((box) => box.top))),
    bottom: Math.min(
      canvas.height,
      Math.max(...listSeen.map((box) => box.bottom)),
    ),
  };
};

/**
 * The view for a canvas that gets narrower, because the agent panel opens.
 * It moves as little as possible:
 *   the nodes still fit         -> nothing moves
 *   the panel would cover some  -> moves left just enough, same zoom
 *   they are too wide           -> zooms out just enough
 */
export const getViewBesidePanel = (
  nodes: Node[],
  view: Viewport,
  canvas: CanvasSize,
  nextWidth: number,
): Viewport => {
  const area = getSeenArea(nodes, view, canvas);
  if (!area || area.right + VIEW_MARGIN <= nextWidth) {
    return view;
  }

  const areaWidth = area.right - area.left;
  const freeWidth = nextWidth - VIEW_MARGIN * 2;
  if (areaWidth <= freeWidth) {
    return { ...view, x: view.x - (area.right + VIEW_MARGIN - nextWidth) };
  }

  const zoom = Math.max(
    Math.min(MIN_ZOOM, view.zoom),
    (view.zoom * freeWidth) / areaWidth,
  );
  const scale = zoom / view.zoom;
  const middleY = (area.top + area.bottom) / 2;
  return {
    x: VIEW_MARGIN - (area.left - view.x) * scale,
    y: middleY - (middleY - view.y) * scale,
    zoom,
  };
};
