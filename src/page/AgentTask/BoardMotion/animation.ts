import { AgentTaskStatus } from "@/electron/type";
import {
  isMotionReduced,
  playCoinPop,
} from "@/page/Agent/ChatView/SidePanel/animation";

// all times are in milliseconds
const APPEAR_STEP = 150;
const NEW_CARD_SLOWNESS = 1.35;
const SLIDE_ANIMATION_ID = "slide";
const WIN_DURATION = 950;

// in a hidden window the browser stops the animation frames
export const canAnimate = (): boolean => !document.hidden && !isMotionReduced();

const playParts = (card: HTMLElement, delay: number, slowness = 1) => {
  playCoinPop(
    card.querySelector(".task-meta-line-icon"),
    delay + 140 * slowness,
    320 * slowness,
  );
  card.querySelector(".task-agent")?.animate(
    [
      { opacity: 0, transform: "translateX(-6px)" },
      { opacity: 1, transform: "none" },
    ],
    {
      duration: 180 * slowness,
      delay: delay + 220 * slowness,
      easing: "ease-out",
      fill: "backwards",
    },
  );
  card.querySelector(".task-priority-pill")?.animate(
    [
      { opacity: 0, transform: "translateX(10px)" },
      { opacity: 1, transform: "none" },
    ],
    {
      duration: 200 * slowness,
      delay: delay + 300 * slowness,
      easing: "ease-out",
      fill: "backwards",
    },
  );
};

// first load: the cards of a column appear one after another, from top to bottom
export const playAppear = (card: HTMLElement, index: number) => {
  const delay = index * APPEAR_STEP;
  card.animate(
    [
      { opacity: 0, transform: "translateY(14px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 350, delay, easing: "ease-out", fill: "backwards" },
  );
  playParts(card, delay);
};

export const playNew = (card: HTMLElement) => {
  card.animate(
    [
      { opacity: 0, transform: "scale(0.7)" },
      { offset: 0.7, opacity: 1, transform: "scale(1.03)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 340, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" },
  );
  playParts(card, 60, NEW_CARD_SLOWNESS);
};

// a deleted card: "copy" is above the board and is removed at the end
export const playDelete = (copy: HTMLElement) => {
  const { transform } = copy.style;
  const animation = copy.animate(
    [
      { opacity: 1, transform },
      { opacity: 0, transform: `${transform} scale(0.8)` },
    ],
    { duration: 200, easing: "ease-in", fill: "forwards" },
  );
  animation.onfinish = () => copy.remove();
};

export const stopSlide = (card: HTMLElement) => {
  card
    .getAnimations()
    .filter((animation) => animation.id === SLIDE_ANIMATION_ID)
    .forEach((animation) => animation.cancel());
};

// a card slides from its last place to its new one, "distance" is in px
export const playSlide = (card: HTMLElement, distance: number) => {
  card.animate(
    [{ transform: `translateY(${distance}px)` }, { transform: "none" }],
    {
      id: SLIDE_ANIMATION_ID,
      duration: 320,
      easing: "cubic-bezier(0.3, 1.25, 0.5, 1)",
    },
  );
};

export const playLand = (card: HTMLElement) => {
  card.animate(
    [
      { transform: "scale(1)" },
      { offset: 0.35, transform: "scale(1.025, 0.965)" },
      { transform: "scale(1)" },
    ],
    { duration: 200, easing: "ease-out" },
  );
};

const playShake = (card: HTMLElement) => {
  card.animate(
    [0, -7, 6, -5, 3, 0].map((distance) => ({
      transform: `translateX(${distance}px)`,
      borderColor: "var(--color-error)",
    })),
    { duration: 460 },
  );
};

const playCountPop = (count: Element | null | undefined) => {
  count?.animate(
    [
      { transform: "scale(1)" },
      { offset: 0.4, transform: "scale(1.3)" },
      { transform: "scale(1)" },
    ],
    { duration: 380, easing: "ease-out" },
  );
};

// the card is in its new column
export const playArrive = (card: HTMLElement) => {
  const column = card.closest<HTMLElement>("[data-column-key]");
  playCountPop(column?.querySelector(".column-count"));
  if (column?.dataset.columnKey === AgentTaskStatus.DONE) {
    card.classList.add("is-won");
    setTimeout(() => card.classList.remove("is-won"), WIN_DURATION);
  }
  if (column?.dataset.columnKey === AgentTaskStatus.FAILED) {
    playShake(card);
  }
};
