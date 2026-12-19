import { IPoint, IRevealContext, clamp } from "./shared";

type IRevealOverlay = {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  pixelRatio: number;
};

type IOverlayRevealOptions = {
  revealContext: IRevealContext;
  durationMs: number;
  keyframeCount: number;
  // edge of the revealed area — becomes the clip-path on the new snapshot
  buildEdgePoints: (progress: number) => IPoint[];
  // paints on the overlay canvas; progress runs 0 → 1
  drawFrame: (overlay: IRevealOverlay, progress: number) => void;
  // true once the screen is fully revealed
  isVisuallyComplete?: (progress: number) => boolean;
};

const OVERLAY_TRANSITION_NAME = "reveal-overlay";
const OVERLAY_DATA_ATTRIBUTE = "data-reveal-overlay";
const MAX_PIXEL_RATIO = 3;

const createOverlay = (): IRevealOverlay | null => {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(window.innerWidth * pixelRatio);
  canvas.height = Math.round(window.innerHeight * pixelRatio);
  canvas.setAttribute(OVERLAY_DATA_ATTRIBUTE, "true");
  canvas.style.setProperty("position", "fixed");
  canvas.style.setProperty("inset", "0");
  canvas.style.setProperty("width", "100vw");
  canvas.style.setProperty("height", "100vh");
  canvas.style.setProperty("pointer-events", "none");
  canvas.style.setProperty("image-rendering", "pixelated");
  canvas.style.setProperty("view-transition-name", OVERLAY_TRANSITION_NAME);

  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }
  return { canvas, context, pixelRatio };
};

const buildClipKeyframes = (
  buildEdgePoints: (progress: number) => IPoint[],
  keyframeCount: number,
): Keyframe[] => {
  const keyframes: Keyframe[] = [];
  for (let frame = 0; frame <= keyframeCount; frame++) {
    const progress = frame / keyframeCount;
    const points = buildEdgePoints(progress)
      .map((point) => `${point.x.toFixed(1)}px ${point.y.toFixed(1)}px`)
      .join(", ");
    keyframes.push({ clipPath: `polygon(${points})`, offset: progress });
  }
  return keyframes;
};

const removeStaleOverlays = () => {
  document
    .querySelectorAll(`[${OVERLAY_DATA_ATTRIBUTE}]`)
    .forEach((element) => {
      element.remove();
    });
};

const animateReveal = async (
  overlay: IRevealOverlay,
  transition: ViewTransition,
  options: IOverlayRevealOptions,
) => {
  const {
    durationMs,
    keyframeCount,
    buildEdgePoints,
    drawFrame,
    isVisuallyComplete,
  } = options;

  try {
    await transition.ready;
  } catch {
    return;
  }

  const animation = document.documentElement.animate(
    buildClipKeyframes(buildEdgePoints, keyframeCount),
    {
      duration: durationMs,
      easing: "linear",
      pseudoElement: "::view-transition-new(root)",
    },
  );

  let isFinished = false;
  animation.finished
    .catch(() => {})
    .finally(() => {
      isFinished = true;
    });

  const renderFrame = () => {
    if (isFinished) {
      return;
    }
    const progress = clamp(
      Number(animation.currentTime || 0) / durationMs,
      0,
      1,
    );
    if (isVisuallyComplete && isVisuallyComplete(progress)) {
      animation.finish();
      return;
    }
    drawFrame(overlay, progress);
    requestAnimationFrame(renderFrame);
  };
  requestAnimationFrame(renderFrame);
};

const runOverlayReveal = (options: IOverlayRevealOptions) => {
  const { revealContext } = options;
  removeStaleOverlays();

  const overlay = createOverlay();
  if (!overlay) {
    revealContext.applyTheme();
    return;
  }

  const transition = document.startViewTransition(() => {
    revealContext.applyTheme();
    document.body.appendChild(overlay.canvas);
  });

  animateReveal(overlay, transition, options);

  transition.finished
    .catch(() => {})
    .finally(() => {
      overlay.canvas.remove();
    });
};

export type { IRevealOverlay };
export { runOverlayReveal };
