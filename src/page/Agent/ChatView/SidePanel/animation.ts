// all times are in milliseconds
const APPEAR_DURATION = 250;
const APPEAR_STEP = 60;
const MOVE_DURATION = 350;
const DROP_STEP = 120;
const GLOW_DURATION = 1500;
const TINT_DURATION = 1200;
const GLOW_WAIT = 250;
const SWAP_WAIT = 100;
const NEW_SWAP_SLOWNESS = 1.35;
export const LEAVE_DURATION = 350;

const MOVE_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

export const isMotionReduced = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// a logo pops in and turns a little, like a coin
export const playCoinPop = (
  logo: Element | null | undefined,
  delay: number,
  duration = 320,
) => {
  if (isMotionReduced()) {
    return;
  }
  logo?.animate(
    [
      { offset: 0, opacity: 0, transform: "scale(0) rotate(-120deg)" },
      { offset: 0.6, opacity: 1, transform: "scale(1.25) rotate(10deg)" },
      { offset: 1, opacity: 1, transform: "none" },
    ],
    { duration, delay, easing: "ease-out", fill: "backwards" },
  );
};

// the text is green or red for a moment, then it goes back to its own color
export const playTint = (text: Element | null, isUp: boolean) => {
  if (isMotionReduced()) {
    return;
  }
  const color = isUp ? "var(--color-success)" : "var(--color-error)";
  text?.animate(
    [
      { offset: 0, color },
      { offset: 0.5, color },
    ],
    { duration: TINT_DURATION, easing: "ease-out" },
  );
};

/**
 * The row plays its swap: the first logo throws the arrow, the second token
 * pops in like a coin, and the dollar value lands at the end.
 * A "slowness" of 1.35 takes 35% longer.
 */
const playSwap = (item: HTMLElement, delay: number, slowness = 1) => {
  const pair = item.querySelector(".pair");
  if (!pair) {
    return;
  }
  // the same order as in TradeItem
  const [fromLogo, , arrow, toLogo, toName] = Array.from(pair.children);
  const usdValue = item.querySelector(".usd");

  fromLogo?.animate(
    [
      { transform: "none" },
      { transform: "translateX(3px)" },
      { transform: "none" },
    ],
    {
      duration: 220 * slowness,
      delay: delay + 120 * slowness,
      easing: "ease-out",
    },
  );
  arrow?.animate(
    [
      { opacity: 0, transform: "translateX(-14px) scaleX(0.3)" },
      { opacity: 1, transform: "none" },
    ],
    {
      duration: 200 * slowness,
      delay: delay + 160 * slowness,
      easing: "ease-out",
      fill: "backwards",
    },
  );
  playCoinPop(toLogo, delay + 280 * slowness, 320 * slowness);
  toName?.animate(
    [
      { opacity: 0, transform: "translateX(-4px)" },
      { opacity: 1, transform: "none" },
    ],
    {
      duration: 180 * slowness,
      delay: delay + 340 * slowness,
      easing: "ease-out",
      fill: "backwards",
    },
  );
  usdValue?.animate(
    [
      { opacity: 0, transform: "translateX(8px)" },
      { opacity: 1, transform: "none" },
    ],
    {
      duration: 200 * slowness,
      delay: delay + 400 * slowness,
      easing: "ease-out",
      fill: "backwards",
    },
  );
};

// when the list opens: the trades appear one after another, from top to bottom
export const playAppear = (item: HTMLElement, index: number) => {
  if (isMotionReduced()) {
    return;
  }
  const delay = index * APPEAR_STEP;
  item.animate(
    [
      { opacity: 0, transform: "translateY(8px)" },
      { opacity: 1, transform: "none" },
    ],
    {
      duration: APPEAR_DURATION,
      delay,
      easing: "ease-out",
      fill: "backwards",
    },
  );
  playSwap(item, delay);
};

// a new trade comes in from the top with a green glow. "order" is 0 for the first one that comes in
export const playDrop = (item: HTMLElement, order: number) => {
  if (isMotionReduced()) {
    return;
  }
  const delay = order * DROP_STEP;
  item.animate(
    [
      { opacity: 0, transform: "translateY(-16px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: MOVE_DURATION, delay, easing: MOVE_EASING, fill: "backwards" },
  );
  item.animate(
    [
      { offset: 0, background: "transparent" },
      {
        offset: 0.1,
        background: "color-mix(in srgb, var(--color-success) 20%, transparent)",
      },
      { offset: 1, background: "transparent" },
    ],
    { duration: GLOW_DURATION, delay: delay + GLOW_WAIT, easing: "ease-out" },
  );
  playSwap(item, delay + SWAP_WAIT, NEW_SWAP_SLOWNESS);
};

// a row slides from its last place to its new one, "distance" is in px
export const playMove = (item: HTMLElement, distance: number) => {
  if (isMotionReduced()) {
    return;
  }
  item.animate(
    [{ transform: `translateY(${distance}px)` }, { transform: "none" }],
    { duration: MOVE_DURATION, easing: MOVE_EASING },
  );
};

// the oldest trade moves down and fades out
export const playLeave = (item: HTMLElement, distance: number) => {
  if (isMotionReduced()) {
    return;
  }
  item.animate(
    [
      { opacity: 1, transform: `translateY(${distance}px)` },
      { opacity: 0, transform: "none" },
    ],
    { duration: LEAVE_DURATION, easing: "ease-out", fill: "forwards" },
  );
};
