const MAX_BEND = 46; // px
const MAX_FRAME_SECONDS = 0.032;
// where the edge bends the most, from the top (0 to 1)
const BEND_POSITION = 0.62;
// stop after this many frames without movement
const REST_FRAMES = 12;

type BendingEdgeInput = {
  host: HTMLElement; // has the class "bending" while the edge moves
  edge: SVGSVGElement; // sits on the edge, with .edge-fill inside, .edge-line is optional
  getEdgeX: () => number; // where the edge is on the screen now, its y for a top edge
  insideX: 1 | -1; // the panel is right (1) or left (-1) of its edge, 1 for a top edge
  // the edge is the top of the host, e.g. a panel that comes up from the bottom
  isTopEdge?: boolean;
  bendRatio: number; // how far the edge stays behind when the panel moves
  stiffness: number; // higher = the edge swings back faster
  damping: number; // higher = less wobble
};

export const isMotionReduced = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const limitBend = (bend: number): number =>
  Math.max(-MAX_BEND, Math.min(MAX_BEND, bend));

// across: how far from the straight edge, along: how far down (or right) the edge
const toPoint = (across: number, along: number, isTopEdge: boolean): string =>
  isTopEdge ? `${along},${across}` : `${across},${along}`;

const getEdgePath = (
  bend: number,
  length: number,
  isTopEdge: boolean,
): string => {
  const bendAt = length * BEND_POSITION;
  const lastControlAt = length - (length - bendAt) * 0.35;
  const point = (across: number, along: number) =>
    toPoint(across, along, isTopEdge);
  return `M${point(0, 0)} C${point(0, bendAt * 0.55)} ${point(bend, bendAt * 0.6)} ${point(bend, bendAt)} S${point(0, lastControlAt)} ${point(0, length)}`;
};

/**
 * The middle of the edge stays behind while the panel moves, then swings
 * back like a spring until it is straight again.
 */
export const bendEdge = (input: BendingEdgeInput) => {
  const { host, edge, getEdgeX, insideX } = input;
  const { bendRatio, stiffness, damping } = input;
  const isTopEdge = Boolean(input.isTopEdge);
  host.classList.add("bending");

  const listFill = edge.querySelectorAll(".edge-fill");
  const line = edge.querySelector(".edge-line");
  let length = isTopEdge ? host.clientWidth : host.clientHeight;
  let lastX = getEdgeX();
  let lastTime = performance.now();
  let bend = 0;
  let speed = 0;
  let restFrames = 0;
  let frameId = 0;

  const drawEdge = () => {
    if (isTopEdge) {
      length = host.clientWidth;
    }
    const path = getEdgePath(limitBend(bend), length, isTopEdge);
    const isInward = bend * insideX > 0;
    const overlapX = isInward ? -insideX : insideX;
    edge.classList.toggle("inward", isInward);
    line?.setAttribute("d", path);
    listFill.forEach((fill) => {
      fill.setAttribute(
        "d",
        `${path} L${toPoint(overlapX, length, isTopEdge)} L${toPoint(overlapX, 0, isTopEdge)} Z`,
      );
    });
    if (isTopEdge) {
      host.style.clipPath = `path("${path} L${length},9999 L0,9999 Z")`;
    }
  };

  const stop = () => {
    cancelAnimationFrame(frameId);
    host.classList.remove("bending");
    if (isTopEdge) {
      host.style.clipPath = "";
    }
  };

  const onFrame = (now: number) => {
    const seconds = Math.min(
      Math.max(now - lastTime, 0) / 1000,
      MAX_FRAME_SECONDS,
    );
    const edgeX = getEdgeX();
    const movedX = edgeX - lastX;
    lastTime = now;
    lastX = edgeX;

    bend -= movedX * bendRatio;
    speed += (-stiffness * bend - damping * speed) * seconds;
    bend += speed * seconds;
    drawEdge();

    const isResting =
      movedX === 0 && Math.abs(bend) < 0.2 && Math.abs(speed) < 2;
    restFrames = isResting ? restFrames + 1 : 0;
    if (restFrames >= REST_FRAMES) {
      stop();
      return;
    }
    frameId = requestAnimationFrame(onFrame);
  };

  drawEdge();
  frameId = requestAnimationFrame(onFrame);
  return stop;
};
