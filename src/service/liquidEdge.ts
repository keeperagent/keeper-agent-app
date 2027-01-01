import { isMotionReduced } from "./bendingEdge";

const MAX_FRAME_SECONDS = 0.032;
const MAX_PULL = 42; // px, how far the edge comes into the window
const HALF_HEIGHT = 64; // px, from the middle of the bulge to its end
const REDUCED_MOTION_PULL = 30; // px, the shape stays still and only fades
const ACCENT_START = 0.25; // from here (0 to 1) the accent color blends in
const FADE_PULL = 10; // px, below this the shape fades, so no thin line stays on the edge
const GONE_PULL = 1; // px, small enough to hide it
const POP_SPEED = 40; // px per second, a very small push before it goes back
const POP_CATCH_UP = 22; // a quick flick pops before the edge came out, so it gets a bigger push

// how the edge moves: a higher damping gives less wobble
const FOLLOW_SPRING = { stiffness: 420, damping: 36 };
const SINK_SPRING = { stiffness: 170, damping: 25 };
const POP_SPRING = { stiffness: 150, damping: 18 };

const limit = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

// starts and ends slowly, so the color never jumps in
const easeInOut = (value: number): number => value * value * (3 - 2 * value);

const getGelPath = (pull: number, y: number): string => {
  const half = HALF_HEIGHT + pull * 0.4;
  return `M0,${y - half} C0,${y - half * 0.45} ${pull},${y - half * 0.5} ${pull},${y} S0,${y + half * 0.45} 0,${y + half}`;
};

// "|" at the start, it folds into "<" while the edge is pulled
const getArrowPath = (pull: number, y: number, progress: number): string => {
  const x = pull * 0.48;
  const fold = 3 * progress;
  const height = 3 + 3.5 * progress;
  return `M${x + fold},${y - height} L${x - fold},${y} L${x + fold},${y + height}`;
};

/**
 * The edge of the window is pulled into the page like soft gel, with an arrow in it.
 *   pull()     follows the fingers, progress goes from 0 to 1
 *   release()  the user stopped: it sinks back
 *   pop()      far enough: it goes back, a bit faster than release()
 */
export const createLiquidEdge = (svg: SVGSVGElement) => {
  const listGel = svg.querySelectorAll(".gel");
  const accent = svg.querySelector<SVGPathElement>(".accent");
  const arrow = svg.querySelector<SVGPathElement>(".arrow");
  const isReduced = isMotionReduced();

  let spring = FOLLOW_SPRING;
  let targetPull = 0;
  let currentPull = 0;
  let speed = 0;
  let y = 0;
  let isPopped = false;
  let lastTime = 0;
  let frameId = 0;

  const draw = (pull: number, progress: number) => {
    const accentLevel = isPopped
      ? 1
      : easeInOut(limit((progress - ACCENT_START) / (1 - ACCENT_START), 0, 1));
    listGel.forEach((gel) => gel.setAttribute("d", getGelPath(pull, y)));
    arrow?.setAttribute("d", getArrowPath(pull, y, progress));
    if (accent && arrow) {
      accent.style.opacity = String(accentLevel);
      arrow.style.opacity = String(progress);
    }
    if (!isReduced) {
      svg.style.opacity = String(limit(pull / FADE_PULL, 0, 1));
    }
  };

  const onFrame = (now: number) => {
    const seconds = Math.min((now - lastTime) / 1000, MAX_FRAME_SECONDS);
    lastTime = now;
    const { stiffness, damping } = spring;
    speed +=
      (stiffness * (targetPull - currentPull) - damping * speed) * seconds;
    currentPull += speed * seconds;

    // below 0 the edge swings out of the window, there is nothing to see
    const visiblePull = Math.max(currentPull, 0);
    draw(visiblePull, limit(visiblePull / MAX_PULL, 0, 1));

    // going back: hide it at once, the spring needs much longer to be fully still
    const isGone = targetPull === 0 && currentPull < GONE_PULL && speed <= 0;
    const isResting =
      isGone ||
      (Math.abs(targetPull - currentPull) < 0.3 && Math.abs(speed) < 3);
    if (!isResting) {
      frameId = requestAnimationFrame(onFrame);
      return;
    }
    frameId = 0;
    if (targetPull === 0) {
      currentPull = 0;
      speed = 0;
      svg.classList.remove("visible");
    }
  };

  const start = () => {
    if (!frameId) {
      lastTime = performance.now();
      frameId = requestAnimationFrame(onFrame);
    }
  };

  const goBack = (nextSpring: typeof FOLLOW_SPRING) => {
    targetPull = 0;
    if (isReduced) {
      svg.style.opacity = "0";
      return;
    }
    spring = nextSpring;
    start();
  };

  return {
    pull: (side: "left" | "right", progress: number, pointerY: number) => {
      const margin = HALF_HEIGHT + MAX_PULL * 0.4;
      y = limit(pointerY, margin, Math.max(margin, svg.clientHeight - margin));
      isPopped = false;
      svg.classList.toggle("right", side === "right");
      svg.classList.add("visible");
      targetPull = MAX_PULL * progress;
      if (isReduced) {
        draw(REDUCED_MOTION_PULL, 1);
        svg.style.opacity = String(progress);
        return;
      }
      spring = FOLLOW_SPRING;
      start();
    },
    release: () => {
      // already back, or on its way
      if (targetPull !== 0) {
        goBack(SINK_SPRING);
      }
    },
    pop: () => {
      isPopped = true;
      speed = POP_SPEED + Math.max(MAX_PULL - currentPull, 0) * POP_CATCH_UP;
      goBack(POP_SPRING);
    },
    stop: () => cancelAnimationFrame(frameId),
  };
};
