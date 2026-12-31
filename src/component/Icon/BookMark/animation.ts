import type { CSSProperties } from "react";
import gsap from "gsap";

// gsap changes the numbers of one shape into the numbers of the next one,
// so all shapes of the bookmark have the same points
const BOOKMARK_SHAPE =
  "M26 6H10V18C10 22.6863 10 30 10 30C10 30 17.9746 23.5 18 23.5C18.0254 23.5 26 30 26 30C26 30 26 22.6863 26 18V6Z";
const PRESSED_SHAPE =
  "M26 6H10V18C10 22.6863 11 28 11 28C11 28 17.5273 19.5 18 19.5C18.4727 19.5 25 28 25 28C25 28 26 22.6863 26 18V6Z";
const STRETCHED_SHAPE =
  "M26 6H10V18C10 22.6863 9 30 9 30C9 30 16.9746 23.5 18 20.5C20.0254 24.5 26 30 27 30C28 30 26 22.6863 26 18V6Z";

// the ribbon that folds down over the icon
const CORNER_SHAPE =
  "M10 6C10 6 14.8758 6 18 6C21.1242 6 26 6 26 6C26 6 26 6 26 6H10C10 6 10 6 10 6Z";

const MARKED_STYLE = {
  "--icon-color": "var(--icon-color-active)",
  "--default-position": "0px",
};
const UNMARKED_STYLE = {
  "--icon-color": "var(--icon-color-default)",
  "--default-position": "32px",
};

// React style types do not know CSS variables like "--icon-color"
export const getIconStyle = (isMarked: boolean) =>
  (isMarked ? MARKED_STYLE : UNMARKED_STYLE) as CSSProperties;

const getBookmark = (button: HTMLElement) =>
  button.querySelectorAll(".default, .filled");
const getCorner = (button: HTMLElement) => button.querySelector(".corner");

export const stopAnimation = (button: HTMLElement) => {
  gsap.killTweensOf([button, ...getBookmark(button), getCorner(button)]);
};

// ends a running animation and puts all shapes back
const resetShapes = (button: HTMLElement) => {
  stopAnimation(button);
  gsap.set(getBookmark(button), { attr: { d: BOOKMARK_SHAPE } });
  gsap.set(getCorner(button), {
    attr: { d: CORNER_SHAPE },
    clearProps: "all",
  });
  gsap.set(button, {
    "--default-y": "0px",
    "--icon-background-height": "19px",
  });
};

const showMarked = (button: HTMLElement) => {
  resetShapes(button);
  gsap.set(button, MARKED_STYLE);
};

const showUnmarked = (button: HTMLElement) => {
  resetShapes(button);
  gsap.set(button, UNMARKED_STYLE);
};

// gray -> green
export const playMark = (button: HTMLElement) => {
  showUnmarked(button);
  const corner = getCorner(button);

  gsap.to(button, {
    "--icon-background-height": "0px",
    duration: 0.1,
    delay: 0.2,
  });
  gsap.to(button, {
    "--default-y": "-28px",
    duration: 0.3,
  });
  gsap.to(corner, {
    keyframes: [
      {
        attr: {
          d: "M10 6C10 6 14.8758 6 18 6C21.1242 6 26 6 26 6C26 6 28 8.5 28 10H8C8 8.5 10 6 10 6Z",
        },
        ease: "none",
        duration: 0.125,
      },
      {
        attr: {
          d: "M9.99999 6C9.99999 6 14.8758 6 18 6C21.1242 6 26 6 26 6C26 6 31 10.5 26 14H9.99999C4.99999 10.5 9.99999 6 9.99999 6Z",
        },
        ease: "none",
        duration: 0.15,
      },
      {
        attr: {
          d: "M7.99998 16.5C7.99998 16.5 9.87579 22.5 18 22.5C26.1242 22.5 28 16.5 28 16.5C28 16.5 31 20 26 23.5H9.99998C4.99998 20 7.99998 16.5 7.99998 16.5Z",
        },
        ease: "power1.in",
        duration: 0.125,
        onComplete: () => {
          gsap.set(corner, {
            "--duration": "0s",
            fill: "var(--icon-color-default)",
            delay: 0.05,
          });
        },
      },
      {
        attr: {
          d: "M8 28C8 28 12.8758 28.5 18 25.5C23.1242 28.5 28 27.5 28 27.5C28 27.5 26 24 26 23.5H10C10 25 8 28 8 28Z",
        },
        ease: "none",
        duration: 0.125,
        onComplete: () => {
          gsap.set(corner, { "--duration": ".5s" });
        },
      },
      {
        attr: {
          d: "M10 30C10 30 17.8758 23.5 18 23.5C18.1242 23.5 26 30 26 30C26 30 26 23.5 26 23H10C10 24.5 10 30 10 30Z",
        },
        ease: "elastic.out(1, 0.7)",
        duration: 0.3,
        delay: 0.1,
        onComplete: () => showMarked(button),
      },
    ],
  });
};

// green -> gray
export const playUnmark = (button: HTMLElement) => {
  showMarked(button);

  gsap.to(button, { "--default-position": "24px", duration: 0.1 });
  gsap.to(getBookmark(button), {
    keyframes: [
      { attr: { d: PRESSED_SHAPE }, duration: 0.15 },
      { attr: { d: STRETCHED_SHAPE }, duration: 0.15 },
      {
        attr: { d: BOOKMARK_SHAPE },
        duration: 0.7,
        ease: "elastic.out(1, 0.3)",
      },
    ],
    onComplete: () => showUnmarked(button),
  });
};
