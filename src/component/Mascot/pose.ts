const FLINCH_SECONDS = 0.09;
const SETTLE_SECONDS = 1;
const SETTLE_PERIOD = 0.3;
const JITTER_PX = 2.2;
const JITTER_SECONDS = 0.5;
export const FLINCH_TOTAL_SECONDS = FLINCH_SECONDS + SETTLE_SECONDS;
export const INHALE_SECONDS = 0.1;

export type Pose = {
  x: number;
  y: number;
  scale: number;
  tilt: number;
  jitter: number;
};

export const REST_POSE: Pose = { x: 0, y: 0, scale: 1, tilt: 0, jitter: 0 };
const FLINCH_POSE: Pose = { x: -8, y: 4, scale: 0.93, tilt: -0.14, jitter: 0 };
const INHALE_POSE: Pose = { ...REST_POSE, scale: 0.96 };

const easeInQuad = (progress: number): number => progress * progress;

const easeOutQuad = (progress: number): number => 1 - (1 - progress) ** 2;

const easeOutElastic = (progress: number): number => {
  if (progress <= 0) {
    return 0;
  }
  if (progress >= 1) {
    return 1;
  }
  const shift = SETTLE_PERIOD / 4;

  return (
    2 ** (-10 * progress) *
      Math.sin(((progress - shift) * Math.PI * 2) / SETTLE_PERIOD) +
    1
  );
};

const blendPose = (from: Pose, to: Pose, amount: number): Pose => ({
  x: from.x + (to.x - from.x) * amount,
  y: from.y + (to.y - from.y) * amount,
  scale: from.scale + (to.scale - from.scale) * amount,
  tilt: from.tilt + (to.tilt - from.tilt) * amount,
  jitter: from.jitter + (to.jitter - from.jitter) * amount,
});

export const getFlinchPose = (elapsed: number): Pose => {
  let pose = REST_POSE;
  if (elapsed < FLINCH_SECONDS) {
    pose = blendPose(
      REST_POSE,
      FLINCH_POSE,
      easeOutQuad(elapsed / FLINCH_SECONDS),
    );
  } else if (elapsed < FLINCH_TOTAL_SECONDS) {
    const settle = (elapsed - FLINCH_SECONDS) / SETTLE_SECONDS;
    pose = blendPose(FLINCH_POSE, REST_POSE, easeOutElastic(settle));
  }
  const jitterProgress = Math.min(1, elapsed / JITTER_SECONDS);

  return { ...pose, jitter: JITTER_PX * (1 - easeOutQuad(jitterProgress)) };
};

export const getInhalePose = (elapsed: number, from: Pose): Pose =>
  blendPose(
    from,
    INHALE_POSE,
    easeInQuad(Math.min(1, elapsed / INHALE_SECONDS)),
  );
