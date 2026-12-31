const MAX_BEND = 46; // px
const MAX_FRAME_SECONDS = 0.032;
// where the edge bends the most, from the top (0 to 1)
const BEND_POSITION = 0.62;
// stop after this many frames without movement
const REST_FRAMES = 12;

type BendingEdgeInput = {
  host: HTMLElement; // has the class "bending" while the edge moves
  edge: SVGSVGElement; // sits on the edge, with .edge-fill inside, .edge-line is optional
  getEdgeX: () => number; // where the edge is on the screen now
  insideX: 1 | -1; // the panel is right (1) or left (-1) of its edge
  bendRatio: number; // how far the edge stays behind when the panel moves
  stiffness: number; // higher = the edge swings back faster
  damping: number; // higher = less wobble
};

export const isMotionReduced = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const limitBend = (bend: number): number =>
  Math.max(-MAX_BEND, Math.min(MAX_BEND, bend));

const getEdgePath = (bend: number, height: number): string => {
  const bendY = height * BEND_POSITION;
  const lowerControlY = height - (height - bendY) * 0.35;
  return `M0,0 C0,${bendY * 0.55} ${bend},${bendY * 0.6} ${bend},${bendY} S0,${lowerControlY} 0,${height}`;
};

/**
 * The middle of the edge stays behind while the panel moves, then swings
 * back like a spring until it is straight again.
 */
export const bendEdge = (input: BendingEdgeInput) => {
  const { host, edge, getEdgeX, insideX } = input;
  const { bendRatio, stiffness, damping } = input;
  host.classList.add("bending");

  const listFill = edge.querySelectorAll(".edge-fill");
  const line = edge.querySelector(".edge-line");
  const height = host.clientHeight;
  let lastX = getEdgeX();
  let lastTime = performance.now();
  let bend = 0;
  let speed = 0;
  let restFrames = 0;
  let frameId = 0;

  const drawEdge = () => {
    const path = getEdgePath(limitBend(bend), height);
    const isInward = bend * insideX > 0;
    const overlapX = isInward ? -insideX : insideX;
    edge.classList.toggle("inward", isInward);
    line?.setAttribute("d", path);
    listFill.forEach((fill) => {
      fill.setAttribute("d", `${path} L${overlapX},${height} L${overlapX},0 Z`);
    });
  };

  const stop = () => {
    cancelAnimationFrame(frameId);
    host.classList.remove("bending");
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
