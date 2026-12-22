import { buildDots, DotPart, DotSet } from "./dots";
import { buildDissolve, Dissolve, stepDissolve } from "./dissolve";
import {
  FLINCH_TOTAL_SECONDS,
  getFlinchPose,
  getInhalePose,
  INHALE_SECONDS,
  Pose,
  REST_POSE,
} from "./pose";
import {
  buildWisp,
  createFlowField,
  createParticles,
  FlowField,
  getCondensed,
  getSmokeLook,
  getWispThinning,
  moveParticle,
  OPENING_SECONDS,
  Particles,
  Point,
  SMOKE_COLOR,
  TRAIL_FADE,
  Wisp,
} from "./smoke";

// Draws the bird on its two canvases, frame by frame

const FULL_TURN = Math.PI * 2;
const FLAP_HZ = 2.4;
const FLAP_ANGLE = 0.32;
const BOB_PX = 3;
const TAIL_HZ = 1.1;
const TAIL_ANGLE = 0.07;
const SPARKLE_HZ = 1.6;
const PUSH_RADIUS = 38;
const PUSH_PX = 12;
const PUSH_FOLLOW = 0.18;
const MAX_STEP_SECONDS = 1 / 30;

type SceneOptions = {
  canvas: HTMLCanvasElement;
  smokeCanvas: HTMLCanvasElement;
  logoUrl: string;
  size: number;
  canvasSize: number;
  dotSpacing: number;
  dotRadius: number;
  hasOpening: boolean;
  isInteractive: boolean;
  isFlapping: boolean;
};

export type MascotScene = {
  start: () => void;
  stop: () => void;
  setFlapping: (isFlapping: boolean) => void;
  flinch: () => void;
  dissolve: () => void;
};

// everything that needs the logo image to be loaded first
type SceneParts = {
  dots: DotSet;
  wisp: Wisp;
  particles: Particles;
  field: FlowField;
  dissolve: Dissolve;
};

type Frame = {
  now: number;
  // since the opening started
  seconds: number;
  stepSeconds: number;
  pose: Pose;
  tiltCos: number;
  tiltSin: number;
  flapAngle: number;
  tailAngle: number;
  bob: number;
  sparkleAlpha: number;
  isOpening: boolean;
  // null until the bird starts to break into smoke
  dissolveSeconds: number | null;
};

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

const rotateAround = (point: Point, pivot: Point, angle: number): Point => {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const distanceX = point[0] - pivot[0];
  const distanceY = point[1] - pivot[1];

  return [
    pivot[0] + distanceX * cos - distanceY * sin,
    pivot[1] + distanceX * sin + distanceY * cos,
  ];
};

const getWave = (seconds: number, frequency: number): number =>
  Math.sin(seconds * FULL_TURN * frequency);

export const createMascotScene = (
  options: SceneOptions,
): MascotScene | null => {
  const { canvas, smokeCanvas, logoUrl, size, canvasSize } = options;
  const { dotSpacing, dotRadius, hasOpening, isInteractive } = options;
  const context = canvas.getContext("2d");
  const smokeContext = smokeCanvas.getContext("2d");
  if (!context || !smokeContext) {
    return null;
  }

  const margin = (canvasSize - size) / 2;
  const center = size / 2;
  const mouse = { x: -9999, y: -9999 };
  let parts: SceneParts | null = null;
  let frameId = 0;
  let isRunning = false;
  let isStopped = false;
  let startTime = 0;
  let lastFrameTime = 0;
  let isTrailCleared = false;

  let isFlapping = options.isFlapping;
  let isResting = !isFlapping;
  let motionSeconds = 0;

  let flinchStart: number | null = null;
  let unlockStart: number | null = null;
  let unlockFromPose = REST_POSE;

  const setupCanvases = () => {
    const pixelRatio = window.devicePixelRatio || 1;
    [context, smokeContext].forEach((target) => {
      target.canvas.width = canvasSize * pixelRatio;
      target.canvas.height = canvasSize * pixelRatio;
      target.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    });
  };

  const onMouseMove = (event: MouseEvent) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = event.clientX - box.left;
    mouse.y = event.clientY - box.top;
  };

  // when the flap is turned off, it goes on until the wing is level
  const stepFlap = (stepSeconds: number) => {
    if (isFlapping) {
      motionSeconds += stepSeconds;
      isResting = false;
      return;
    }
    if (isResting) {
      return;
    }

    const nextSeconds = motionSeconds + stepSeconds;
    const before = getWave(motionSeconds, FLAP_HZ);
    const after = getWave(nextSeconds, FLAP_HZ);
    if (Math.sign(before) !== Math.sign(after)) {
      motionSeconds = Math.round(nextSeconds * 2 * FLAP_HZ) / (2 * FLAP_HZ);
      isResting = true;
    } else {
      motionSeconds = nextSeconds;
    }
  };

  const getCurrentPose = (now: number): Pose => {
    if (unlockStart !== null) {
      return getInhalePose((now - unlockStart) / 1000, unlockFromPose);
    }
    if (flinchStart === null) {
      return REST_POSE;
    }

    const flinchSeconds = (now - flinchStart) / 1000;
    if (flinchSeconds >= FLINCH_TOTAL_SECONDS) {
      flinchStart = null;
      return REST_POSE;
    }

    return getFlinchPose(flinchSeconds);
  };

  const getDissolveSeconds = (now: number): number | null => {
    if (unlockStart === null) {
      return null;
    }
    const unlockSeconds = (now - unlockStart) / 1000;

    return unlockSeconds >= INHALE_SECONDS
      ? unlockSeconds - INHALE_SECONDS
      : null;
  };

  const isOpeningAt = (now: number): boolean =>
    hasOpening && (now - startTime) / 1000 < OPENING_SECONDS;

  const getFrame = (now: number): Frame => {
    const stepSeconds = Math.min(
      MAX_STEP_SECONDS,
      Math.max(0, (now - lastFrameTime) / 1000),
    );
    lastFrameTime = now;
    stepFlap(stepSeconds);
    const flapPhase = getWave(motionSeconds, FLAP_HZ);
    const pose = getCurrentPose(now);

    return {
      now,
      seconds: (now - startTime) / 1000,
      stepSeconds,
      pose,
      tiltCos: Math.cos(pose.tilt),
      tiltSin: Math.sin(pose.tilt),
      flapAngle: flapPhase * FLAP_ANGLE,
      tailAngle: getWave(motionSeconds, TAIL_HZ) * TAIL_ANGLE,
      bob: -flapPhase * BOB_PX,
      sparkleAlpha: isResting
        ? 1
        : 0.55 + 0.45 * getWave(motionSeconds, SPARKLE_HZ),
      isOpening: isOpeningAt(now),
      dissolveSeconds: getDissolveSeconds(now),
    };
  };

  // old smoke fades a little each frame, which leaves trails
  const fadeTrails = (isSmoking: boolean) => {
    if (isSmoking) {
      isTrailCleared = false;
      smokeContext.globalCompositeOperation = "destination-out";
      smokeContext.fillStyle = `rgba(0, 0, 0, ${TRAIL_FADE})`;
      smokeContext.fillRect(0, 0, canvasSize, canvasSize);
      smokeContext.globalCompositeOperation = "source-over";
      return;
    }
    if (!isTrailCleared) {
      smokeContext.clearRect(0, 0, canvasSize, canvasSize);
      isTrailCleared = true;
    }
  };

  const drawPuff = (
    puffX: number,
    puffY: number,
    radius: number,
    alpha: number,
  ) => {
    smokeContext.fillStyle = `rgba(${SMOKE_COLOR}, ${alpha.toFixed(3)})`;
    smokeContext.beginPath();
    smokeContext.arc(puffX, puffY, radius, 0, FULL_TURN);
    smokeContext.fill();
  };

  const drawSmoke = (
    smokeX: number,
    smokeY: number,
    age: number,
    thinning: number,
  ) => {
    const look = getSmokeLook(age, thinning);
    if (look) {
      drawPuff(smokeX, smokeY, look.radius, look.alpha);
    }
  };

  const drawDot = (
    dotX: number,
    dotY: number,
    color: string,
    alpha: number,
  ) => {
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.beginPath();
    context.arc(dotX, dotY, dotRadius, 0, FULL_TURN);
    context.fill();
  };

  // the leftover wisp: smoke only, thinning out on its way
  const drawWisp = ({ wisp, field }: SceneParts, frame: Frame) => {
    const { seconds, stepSeconds } = frame;
    for (let index = 0; index < wisp.release.length; index += 1) {
      const age = seconds - wisp.release[index];
      if (age <= 0) {
        continue;
      }

      moveParticle({
        particles: wisp.particles,
        index,
        age,
        stepSeconds,
        seconds,
        spread: wisp.spread[index],
        field,
        size,
        target: null,
      });
      drawSmoke(
        wisp.particles.x[index] + margin,
        wisp.particles.y[index] + margin,
        age,
        getWispThinning(age),
      );
    }
  };

  // where the dot sits on the canvas, before the cursor push
  const placeDot = (dots: DotSet, index: number, frame: Frame): Point => {
    const { now, pose, tiltCos, tiltSin, flapAngle, tailAngle, bob } = frame;
    const part = dots.parts[index] as DotPart;
    let point: Point = [dots.x[index], dots.y[index]];
    if (part === DotPart.Wing) {
      point = rotateAround(point, dots.wingPivot, flapAngle);
    } else if (part === DotPart.Tail) {
      point = rotateAround(point, dots.tailPivot, tailAngle);
    }

    const fromCenterX = point[0] - center;
    const fromCenterY = point[1] - center;
    const tiltedX = fromCenterX * tiltCos - fromCenterY * tiltSin;
    const tiltedY = fromCenterX * tiltSin + fromCenterY * tiltCos;
    let dotX = center + tiltedX * pose.scale + pose.x + margin;
    let dotY = center + tiltedY * pose.scale + pose.y + margin + bob;
    if (pose.jitter > 0) {
      dotX += Math.sin(index * 12.9898 + now * 0.05) * pose.jitter;
      dotY += Math.cos(index * 78.233 + now * 0.05) * pose.jitter;
    }

    return [dotX, dotY];
  };

  // eased, so dots drift away and back
  const pushFromCursor = (
    { pushX, pushY }: DotSet,
    index: number,
    [dotX, dotY]: Point,
  ): Point => {
    if (!isInteractive) {
      return [dotX, dotY];
    }

    const distanceX = dotX - mouse.x;
    const distanceY = dotY - mouse.y;
    const distance = Math.hypot(distanceX, distanceY);
    let targetPushX = 0;
    let targetPushY = 0;
    if (distance < PUSH_RADIUS && distance > 0.01) {
      const strength = (1 - distance / PUSH_RADIUS) ** 2 * PUSH_PX;
      targetPushX = (distanceX / distance) * strength;
      targetPushY = (distanceY / distance) * strength;
    }
    pushX[index] += (targetPushX - pushX[index]) * PUSH_FOLLOW;
    pushY[index] += (targetPushY - pushY[index]) * PUSH_FOLLOW;

    return [dotX + pushX[index], dotY + pushY[index]];
  };

  // the unlock: a dot that has left drifts off as smoke
  const drawDissolvingDot = (
    { dots, dissolve, field }: SceneParts,
    index: number,
    [dotX, dotY]: Point,
    age: number,
    { seconds, stepSeconds }: Frame,
  ) => {
    const look = stepDissolve({
      dissolve,
      index,
      age,
      stepSeconds,
      seconds,
      fromX: dotX - margin,
      fromY: dotY - margin,
      center,
      field,
      size,
    });
    if (!look) {
      return;
    }

    const smokeX = dissolve.x[index] + margin;
    const smokeY = dissolve.y[index] + margin;
    drawPuff(smokeX, smokeY, look.smokeRadius, look.smokeAlpha);
    if (look.dotAlpha > 0) {
      drawDot(smokeX, smokeY, dots.colors[index], look.dotAlpha);
    }
  };

  // the opening: a dot arrives as smoke, then turns solid in its place
  const drawOpeningDot = (
    { dots, particles, field }: SceneParts,
    index: number,
    [dotX, dotY]: Point,
    alpha: number,
    { seconds, stepSeconds }: Frame,
  ) => {
    const age = seconds - dots.release[index];
    if (age <= 0) {
      return;
    }

    moveParticle({
      particles,
      index,
      age,
      stepSeconds,
      seconds,
      spread: dots.spread[index],
      field,
      size,
      target: [dotX - margin, dotY - margin],
    });
    const condensed = getCondensed(age);
    const smokeX = particles.x[index] + margin;
    const smokeY = particles.y[index] + margin;
    const currentX = smokeX + (dotX - smokeX) * condensed;
    const currentY = smokeY + (dotY - smokeY) * condensed;
    drawSmoke(currentX, currentY, age, condensed);
    if (condensed > 0) {
      drawDot(currentX, currentY, dots.colors[index], alpha * condensed);
    }
  };

  const drawBirdDot = (sceneParts: SceneParts, index: number, frame: Frame) => {
    const { dots, dissolve } = sceneParts;
    const { dissolveSeconds, isOpening, sparkleAlpha } = frame;
    const point = pushFromCursor(dots, index, placeDot(dots, index, frame));

    if (dissolveSeconds !== null) {
      const dissolveAge = dissolveSeconds - dissolve.release[index];
      if (dissolveAge > 0) {
        drawDissolvingDot(sceneParts, index, point, dissolveAge, frame);
        return;
      }
    }

    const alpha = dots.parts[index] === DotPart.Sparkle ? sparkleAlpha : 1;
    if (isOpening) {
      drawOpeningDot(sceneParts, index, point, alpha, frame);
      return;
    }
    drawDot(point[0], point[1], dots.colors[index], alpha);
  };

  const draw = (sceneParts: SceneParts, now: number) => {
    const frame = getFrame(now);
    context.clearRect(0, 0, canvasSize, canvasSize);
    fadeTrails(frame.isOpening || frame.dissolveSeconds !== null);
    if (frame.isOpening) {
      drawWisp(sceneParts, frame);
    }
    for (let index = 0; index < sceneParts.dots.x.length; index += 1) {
      drawBirdDot(sceneParts, index, frame);
    }
    context.globalAlpha = 1;
  };

  const isStill = (now: number): boolean =>
    !isFlapping &&
    isResting &&
    !isInteractive &&
    !isOpeningAt(now) &&
    unlockStart === null &&
    flinchStart === null;

  const loop = (now: number) => {
    if (!parts) {
      return;
    }
    draw(parts, now);
    if (isStill(now)) {
      isRunning = false;
      return;
    }
    frameId = requestAnimationFrame(loop);
  };

  // the loop sleeps while the bird is still, so every change wakes it
  const wake = () => {
    if (isRunning || isStopped || !parts) {
      return;
    }
    isRunning = true;
    lastFrameTime = performance.now();
    frameId = requestAnimationFrame(loop);
  };

  const start = () => {
    setupCanvases();
    loadImage(logoUrl)
      .then((image) => {
        if (isStopped) {
          return;
        }
        const dots = buildDots(image, { size, spacing: dotSpacing });
        parts = {
          dots,
          wisp: buildWisp(),
          particles: createParticles(dots.x.length),
          field: createFlowField(size),
          dissolve: buildDissolve(dots.y, size),
        };
        startTime = performance.now();
        if (isInteractive) {
          window.addEventListener("mousemove", onMouseMove);
        }
        wake();
      })
      .catch(() => {});
  };

  const stop = () => {
    isStopped = true;
    cancelAnimationFrame(frameId);
    window.removeEventListener("mousemove", onMouseMove);
  };

  const setFlapping = (nextIsFlapping: boolean) => {
    isFlapping = nextIsFlapping;
    if (isFlapping) {
      wake();
    }
  };

  const flinch = () => {
    flinchStart = performance.now();
    wake();
  };

  const dissolve = () => {
    const now = performance.now();
    if (flinchStart !== null) {
      unlockFromPose = getFlinchPose((now - flinchStart) / 1000);
    }
    unlockStart = now;
    wake();
  };

  return { start, stop, setFlapping, flinch, dissolve };
};
