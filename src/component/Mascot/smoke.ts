export type Point = [number, number];

const SOURCE: Point = [0.5, 1.02];
const SOURCE_JITTER = 0.025;
const BIRD_ENTRY: Point = [0.5, 0.88];
const WIND: Point = [0.08, -1.6];
const WIND_LENGTH = Math.hypot(WIND[0], WIND[1]);
const WIND_SIDE: Point = [WIND[1] / WIND_LENGTH, -WIND[0] / WIND_LENGTH];

const EMIT_SECONDS = 0.95;
const TRAVEL_SECONDS = 1.0;
const CONDENSE_FROM = 0.6;
const ATTRACT = 8;

const NOISE_SCALE = 0.15;
const NOISE_DRIFT = 0.7;
const CURL_SPEED = 2.0;
const CURL_FULL_FROM = 0.4;
const SPEED_VARIATION = 0.45;
const SIDE_SCATTER = 1.0;
const SIDE_SCATTER_FULL_FROM = 0.6;

export const TRAIL_FADE = 0.08;
const SMOKE_RADIUS = 0.9;
const SMOKE_GROW = 0.9;
const SMOKE_ALPHA = 0.04;
const SMOKE_START_OPACITY = 0.06;
const SMOKE_FULL_FROM = 0.65;
export const SMOKE_COLOR = "176, 168, 222";

const WISP_COUNT = 160;
const WISP_START = 0.6;
const WISP_SECONDS = 0.37;

export const OPENING_SECONDS = Math.max(
  EMIT_SECONDS + TRAVEL_SECONDS,
  EMIT_SECONDS * WISP_START + WISP_SECONDS + TRAVEL_SECONDS,
);

export type Particles = {
  x: Float32Array;
  y: Float32Array;
  isStarted: Uint8Array;
  speed: Float32Array;
  side: Float32Array;
};

export type Wisp = {
  release: Float32Array;
  spread: Float32Array;
  particles: Particles;
};

export type FlowField = (x: number, y: number, seconds: number) => Point;

// a rough gaussian in -1..1
export const getSpread = (): number =>
  (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

export const smoothStep = (from: number, to: number, value: number): number => {
  const local = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return local * local * (3 - 2 * local);
};

const fade = (value: number): number =>
  value * value * value * (value * (value * 6 - 15) + 10);

// smooth random values on a grid, blended between its points
const createValueNoise = (seed: number) => {
  const hash = (column: number, row: number): number => {
    const value = Math.sin(column * 127.1 + row * 311.7 + seed) * 43758.5453;
    return value - Math.floor(value);
  };

  return (x: number, y: number): number => {
    const column = Math.floor(x);
    const row = Math.floor(y);
    const localX = fade(x - column);
    const localY = fade(y - row);
    const topLeft = hash(column, row);
    const topRight = hash(column + 1, row);
    const bottomLeft = hash(column, row + 1);
    const bottomRight = hash(column + 1, row + 1);
    const top = topLeft + (topRight - topLeft) * localX;
    const bottom = bottomLeft + (bottomRight - bottomLeft) * localX;

    return top + (bottom - top) * localY;
  };
};

export const createFlowField = (size: number): FlowField => {
  const noise = createValueNoise(Math.random() * 1000);
  const scale = 1 / (NOISE_SCALE * size);
  const step = 0.01;

  const sample = (x: number, y: number, seconds: number): number => {
    const drift = seconds * NOISE_DRIFT;
    return (
      noise(x + drift, y) + 0.6 * noise(x * 2.1 - drift * 1.3, y * 2.1 + 7.7)
    );
  };

  return (x, y, seconds) => {
    const noiseX = x * scale;
    const noiseY = y * scale;
    const slopeY =
      (sample(noiseX, noiseY + step, seconds) -
        sample(noiseX, noiseY - step, seconds)) /
      (2 * step);
    const slopeX =
      (sample(noiseX + step, noiseY, seconds) -
        sample(noiseX - step, noiseY, seconds)) /
      (2 * step);

    return [slopeY * CURL_SPEED * size, -slopeX * CURL_SPEED * size];
  };
};

export const createParticles = (count: number): Particles => {
  const particles: Particles = {
    x: new Float32Array(count),
    y: new Float32Array(count),
    isStarted: new Uint8Array(count),
    speed: new Float32Array(count),
    side: new Float32Array(count),
  };
  for (let index = 0; index < count; index += 1) {
    particles.speed[index] = getSpread();
    particles.side[index] = getSpread();
  }

  return particles;
};

export const getReleaseTimes = (
  x: Float32Array,
  y: Float32Array,
  size: number,
): Float32Array => {
  const entryX = BIRD_ENTRY[0] * size;
  const entryY = BIRD_ENTRY[1] * size;
  const order = Array.from(x, (_, index) => index).sort(
    (first, second) =>
      Math.hypot(x[first] - entryX, y[first] - entryY) -
      Math.hypot(x[second] - entryX, y[second] - entryY),
  );
  const release = new Float32Array(x.length);
  order.forEach((dotIndex, rank) => {
    const share = rank / Math.max(1, order.length - 1);
    release[dotIndex] = EMIT_SECONDS * Math.sqrt(share);
  });

  return release;
};

export const buildWisp = (): Wisp => {
  const wisp: Wisp = {
    release: new Float32Array(WISP_COUNT),
    spread: new Float32Array(WISP_COUNT),
    particles: createParticles(WISP_COUNT),
  };
  for (let index = 0; index < WISP_COUNT; index += 1) {
    wisp.release[index] =
      EMIT_SECONDS * WISP_START + Math.random() * WISP_SECONDS;
    wisp.spread[index] = getSpread();
  }

  return wisp;
};

type MoveOptions = {
  particles: Particles;
  index: number;
  age: number;
  stepSeconds: number;
  seconds: number;
  spread: number;
  field: FlowField;
  size: number;
  target: Point | null;
};

export const moveParticle = (options: MoveOptions) => {
  const { particles, index, age, stepSeconds, seconds, spread } = options;
  const { field, size, target } = options;
  if (!particles.isStarted[index]) {
    particles.x[index] = (SOURCE[0] + spread * SOURCE_JITTER) * size;
    particles.y[index] = (SOURCE[1] - spread * SOURCE_JITTER) * size;
    particles.isStarted[index] = 1;
  }

  const trip = Math.min(1, age / TRAVEL_SECONDS);
  const x = particles.x[index];
  const y = particles.y[index];
  const [swirlX, swirlY] = field(x, y, seconds);
  const swirl = Math.min(1, trip / CURL_FULL_FROM);
  const wind = 1 - trip;
  const windSpeed = wind * (1 + particles.speed[index] * SPEED_VARIATION);
  const scatter =
    particles.side[index] *
    SIDE_SCATTER *
    size *
    wind *
    Math.min(1, trip / SIDE_SCATTER_FULL_FROM);
  let velocityX =
    WIND[0] * size * windSpeed - WIND_SIDE[0] * scatter + swirlX * swirl;
  let velocityY =
    WIND[1] * size * windSpeed - WIND_SIDE[1] * scatter + swirlY * swirl;

  if (target) {
    const pull = ATTRACT * trip * trip;
    velocityX += (target[0] - x) * pull;
    velocityY += (target[1] - y) * pull;
  }
  particles.x[index] = x + velocityX * stepSeconds;
  particles.y[index] = y + velocityY * stepSeconds;
};

export const getCondensed = (age: number): number =>
  smoothStep(CONDENSE_FROM, 1, Math.min(1, age / TRAVEL_SECONDS));

export const getSmokeLook = (
  age: number,
  thinning: number,
): { radius: number; alpha: number } | null => {
  const trip = age / TRAVEL_SECONDS;
  if (trip <= 0 || trip >= 1 || thinning >= 1) {
    return null;
  }
  const fadeIn =
    SMOKE_START_OPACITY +
    (1 - SMOKE_START_OPACITY) * smoothStep(0, SMOKE_FULL_FROM, trip);

  return {
    radius: SMOKE_RADIUS * (1 + SMOKE_GROW * Math.min(1, trip * 2)),
    alpha: SMOKE_ALPHA * fadeIn * (1 - thinning),
  };
};

export const getWispThinning = (age: number): number =>
  Math.min(1, Math.max(0, age / TRAVEL_SECONDS));
