import { canAnimate } from "../../BoardMotion/animation";

const PIN_DURATION = 420;
const RETRY_DURATION = 480;

const playIcon = (
  button: HTMLElement,
  listFrame: Keyframe[],
  options: { duration: number; easing: string },
  onDone: () => void,
) => {
  const icon = button.querySelector("svg");
  if (!icon || !canAnimate()) {
    onDone();
    return;
  }
  icon.animate(listFrame, options);
  setTimeout(onDone, options.duration);
};

export const playPin = (button: HTMLElement, onDone: () => void) => {
  playIcon(
    button,
    [
      { transform: "translateY(-13px) rotate(24deg)" },
      { offset: 0.5, transform: "translateY(2px) scale(1.12, 0.82)" },
      { offset: 0.74, transform: "translateY(-3px) scale(0.96, 1.06)" },
      { transform: "none" },
    ],
    { duration: PIN_DURATION, easing: "ease-in" },
    onDone,
  );
};

export const playRetry = (button: HTMLElement, onDone: () => void) => {
  if (button.dataset.isRetrying) {
    return;
  }
  button.dataset.isRetrying = "true";

  playIcon(
    button,
    [{ transform: "rotate(0)" }, { transform: "rotate(720deg)" }],
    { duration: RETRY_DURATION, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
    () => {
      delete button.dataset.isRetrying;
      onDone();
    },
  );
};
