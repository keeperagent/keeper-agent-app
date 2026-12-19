type IRevealContext = {
  originX: number;
  originY: number;
  nextIsLightMode: boolean;
  applyTheme: () => void;
};

type IPoint = { x: number; y: number };

const TWO_PI = Math.PI * 2;

// mulberry32: small deterministic PRNG so every toggle gets its own shape
const createRandom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

const createSeed = () => {
  return Math.floor(Math.random() * 4294967296);
};

const clamp = (value: number, min: number, max: number) => {
  return Math.min(Math.max(value, min), max);
};

const easeInOutCubic = (progress: number) => {
  if (progress < 0.5) {
    return 4 * progress * progress * progress;
  }
  return 1 - Math.pow(-2 * progress + 2, 3) / 2;
};

const easeOutCubic = (progress: number) => {
  return 1 - Math.pow(1 - progress, 3);
};

const getFarthestCornerDistance = (
  originX: number,
  originY: number,
  viewportWidth: number,
  viewportHeight: number,
) => {
  return Math.max(
    Math.hypot(originX, originY),
    Math.hypot(viewportWidth - originX, originY),
    Math.hypot(originX, viewportHeight - originY),
    Math.hypot(viewportWidth - originX, viewportHeight - originY),
  );
};

export type { IRevealContext, IPoint };
export {
  TWO_PI,
  createRandom,
  createSeed,
  clamp,
  easeInOutCubic,
  easeOutCubic,
  getFarthestCornerDistance,
};
