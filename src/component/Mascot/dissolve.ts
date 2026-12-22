import { FlowField, getSpread, smoothStep } from "./smoke";

// The unlock: the bird breaks back into smoke

const RELEASE_SECONDS = 0.25;
const RELEASE_RANDOMNESS = 0.35;
const BURST_SPEED = 0.9;
const BURST_DECAY = 4;
const RISE_SPEED = 0.6;
const RISE_FULL_SECONDS = 0.3;
const SWIRL_SHARE = 0.8;
const SWIRL_FULL_SECONDS = 0.2;
const DOT_FADE_SECONDS = 0.3;
const SMOKE_SECONDS = 0.55;
const SMOKE_RADIUS = 0.9;
const SMOKE_GROW = 1.4;
const SMOKE_ALPHA = 0.05;

export const DISSOLVE_SECONDS = RELEASE_SECONDS + SMOKE_SECONDS;

export type Dissolve = {
  release: Float32Array;
  speed: Float32Array;
  x: Float32Array;
  y: Float32Array;
  velocityX: Float32Array;
  velocityY: Float32Array;
  isStarted: Uint8Array;
};

export type DissolveLook = {
  dotAlpha: number;
  smokeRadius: number;
  smokeAlpha: number;
};

// the release order: top first, blurred
export const buildDissolve = (y: Float32Array, size: number): Dissolve => {
  const count = y.length;
  const dissolve: Dissolve = {
    release: new Float32Array(count),
    speed: new Float32Array(count),
    x: new Float32Array(count),
    y: new Float32Array(count),
    velocityX: new Float32Array(count),
    velocityY: new Float32Array(count),
    isStarted: new Uint8Array(count),
  };
  for (let index = 0; index < count; index += 1) {
    const height = Math.min(1, Math.max(0, y[index] / size));
    const order =
      (height + Math.random() * RELEASE_RANDOMNESS) / (1 + RELEASE_RANDOMNESS);
    dissolve.release[index] = order * RELEASE_SECONDS;
    dissolve.speed[index] = 1 + getSpread() * 0.4;
  }

  return dissolve;
};

type StepOptions = {
  dissolve: Dissolve;
  index: number;
  // seconds since this dot left its place
  age: number;
  stepSeconds: number;
  seconds: number;
  fromX: number;
  fromY: number;
  center: number;
  field: FlowField;
  size: number;
};

export const stepDissolve = (options: StepOptions): DissolveLook | null => {
  const { dissolve, index, age, stepSeconds, seconds } = options;
  const { fromX, fromY, center, field, size } = options;
  if (age >= SMOKE_SECONDS) {
    return null;
  }
  if (!dissolve.isStarted[index]) {
    dissolve.isStarted[index] = 1;
    dissolve.x[index] = fromX;
    dissolve.y[index] = fromY;
    const outX = fromX - center;
    const outY = fromY - center;
    const distance = Math.hypot(outX, outY) || 1;
    const burst = BURST_SPEED * size * dissolve.speed[index];
    dissolve.velocityX[index] = (outX / distance) * burst;
    dissolve.velocityY[index] = (outY / distance) * burst;
  }

  const x = dissolve.x[index];
  const y = dissolve.y[index];
  const decay = Math.exp(-BURST_DECAY * stepSeconds);
  dissolve.velocityX[index] *= decay;
  dissolve.velocityY[index] *= decay;
  const [swirlX, swirlY] = field(x, y, seconds);
  const swirl = SWIRL_SHARE * Math.min(1, age / SWIRL_FULL_SECONDS);
  const rise = RISE_SPEED * size * Math.min(1, age / RISE_FULL_SECONDS);
  dissolve.x[index] =
    x + (dissolve.velocityX[index] + swirlX * swirl) * stepSeconds;
  dissolve.y[index] =
    y + (dissolve.velocityY[index] - rise + swirlY * swirl) * stepSeconds;
  const life = age / SMOKE_SECONDS;

  return {
    dotAlpha: 1 - smoothStep(0, DOT_FADE_SECONDS, age),
    smokeRadius: SMOKE_RADIUS * (1 + SMOKE_GROW * life),
    smokeAlpha: SMOKE_ALPHA * (1 - life) * smoothStep(0, 0.08, age),
  };
};
