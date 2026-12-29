// all times are in milliseconds
const ENTER_DURATION = 450;
const SHAKE_DURATION = 350;
export const LEAVE_DURATION = 300;

// the card lands at this part of the enter animation, the rest is the wobble
const LAND_OFFSET = 0.6;
const FLIGHT_STEPS = 12;
// how high the curve goes above the card, in px
const CURVE_HEIGHT = 40;

const WOBBLE_KEYFRAMES: Keyframe[] = [
  { offset: 0.72, transform: "rotate(-5deg) scale(1.04)" },
  { offset: 0.86, transform: "rotate(3deg)" },
  { offset: 1, transform: "none" },
];

const isMotionReduced = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// a curve from the attach button to the place of the card, the card turns and grows on the way
const getTossKeyframes = (card: HTMLElement, button: HTMLElement) => {
  const cardRect = card.getBoundingClientRect();
  const buttonRect = button.getBoundingClientRect();
  const startX =
    buttonRect.left + buttonRect.width / 2 - cardRect.left - cardRect.width / 2;
  const startY =
    buttonRect.top + buttonRect.height / 2 - cardRect.top - cardRect.height / 2;

  const flight: Keyframe[] = [];
  for (let step = 0; step <= FLIGHT_STEPS; step++) {
    const time = step / FLIGHT_STEPS;
    // fast at the start, slow at the end
    const progress = 1 - (1 - time) ** 2;
    const rest = 1 - progress;
    const positionX = startX * rest;
    const positionY = startY * rest * rest - 2 * CURVE_HEIGHT * rest * progress;
    const angle = -25 * rest + 6 * progress;
    const scale = 0.2 + 0.8 * progress;

    flight.push({
      offset: time * LAND_OFFSET,
      opacity: Math.min(1, time * 4),
      transform: `translate(${positionX}px, ${positionY}px) rotate(${angle}deg) scale(${scale})`,
    });
  }

  return [...flight, ...WOBBLE_KEYFRAMES];
};

// for files that are pasted or dragged in
const getDropKeyframes = (): Keyframe[] => [
  {
    offset: 0,
    opacity: 0,
    transform: "translateY(-6rem) rotate(-12deg)",
    easing: "ease-in",
  },
  { offset: LAND_OFFSET, opacity: 1, transform: "rotate(6deg)" },
  ...WOBBLE_KEYFRAMES,
];

/**
 * Plays when a file is added.
 * With a button, the card is tossed from it. Without one, the card drops in from above.
 */
export const playEnter = (
  card: HTMLElement,
  button: HTMLElement | null,
  delay: number,
): Animation | null => {
  if (isMotionReduced()) {
    return null;
  }
  const keyframes = button
    ? getTossKeyframes(card, button)
    : getDropKeyframes();
  return card.animate(keyframes, {
    duration: ENTER_DURATION,
    delay,
    fill: "backwards",
  });
};

export const playShake = (button: HTMLElement) => {
  if (isMotionReduced()) {
    return;
  }
  button.animate(
    [
      { transform: "none" },
      { transform: "rotate(-16deg) scale(1.1)" },
      { transform: "rotate(12deg) scale(1.1)" },
      { transform: "rotate(-6deg)" },
      { transform: "none" },
    ],
    { duration: SHAKE_DURATION, easing: "ease-out" },
  );
};

/**
 * Plays when a file is removed: the card tips over and falls, its place closes at the same time.
 * For the last file the height closes, so the message box gets lower smoothly.
 */
export const playLeave = (
  slot: HTMLElement,
  card: HTMLElement,
  isLastFile: boolean,
) => {
  if (isMotionReduced()) {
    return;
  }
  const { width, height } = slot.getBoundingClientRect();
  // the card keeps its size while its place gets smaller
  card.style.width = `${width}px`;

  card.animate(
    [
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: "translateY(6rem) rotate(18deg) scale(0.9)" },
    ],
    { duration: LEAVE_DURATION, easing: "ease-in", fill: "forwards" },
  );

  if (isLastFile) {
    slot.animate([{ height: `${height}px` }, { height: "0" }], {
      duration: LEAVE_DURATION,
      easing: "ease-in-out",
      fill: "forwards",
    });
    return;
  }

  // -0.6rem is the gap between two files, a bit more than that makes the small bounce
  slot.animate(
    [
      { offset: 0, width: `${width}px`, marginRight: "0" },
      { offset: 0.75, width: "0", marginRight: "-1.1rem" },
      { offset: 1, width: "0", marginRight: "-0.6rem" },
    ],
    { duration: LEAVE_DURATION, easing: "ease-out", fill: "forwards" },
  );
};
