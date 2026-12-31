import type { RefObject } from "react";
import { canAnimate, playArrive, playLand } from "./animation";

const FLY_HEIGHT = 34;
const FLY_TILT = 4;
export const DRAG_SCALE = 1.03;
// a dropped card waits this long for its new column, then it flies back
const DROP_WAIT_MS = 1000;

// a place on the screen, in px
export type CardPlace = { left: number; top: number; tilt: number };

type Flight = CardPlace & {
  copy: HTMLElement;
  isDrop: boolean;
  frameId?: number;
  timer?: ReturnType<typeof setTimeout>;
};

export const isInView = (
  card: HTMLElement,
  top: number,
  height: number,
): boolean => {
  const body = card.closest(".column-body")?.getBoundingClientRect();
  return Boolean(body && top + height > body.top && top < body.bottom);
};

const easeInOut = (progress: number): number =>
  progress < 0.5 ? 4 * progress ** 3 : 1 - (2 - 2 * progress) ** 3 / 2;

const easeOut = (progress: number): number => 1 - (1 - progress) ** 3;

const getTransform = (place: CardPlace, scale: number): string =>
  `translate(${place.left}px, ${place.top}px) rotate(${place.tilt}deg) scale(${scale})`;

// a copy of the card that can move above the board
export const createCopy = (
  card: HTMLElement,
  width: number,
  place: CardPlace,
  scale = 1,
): HTMLElement => {
  const copy = card.cloneNode(true) as HTMLElement;
  copy.classList.remove("is-running", "is-won");
  Object.assign(copy.style, {
    position: "fixed",
    left: "0",
    top: "0",
    zIndex: "50",
    width: `${width}px`,
    margin: "0",
    opacity: "1",
    visibility: "visible",
    pointerEvents: "none",
    transition: "none",
    transform: getTransform(place, scale),
  });
  return copy;
};

/**
 * Cards that fly above the board. A copy of the card flies to the real card,
 * which is hidden until the copy lands.
 */
export const createFlight = (boardRef: RefObject<HTMLDivElement>) => {
  const mapFlight = new Map<number, Flight>();

  const getCard = (id: number) =>
    boardRef.current?.querySelector<HTMLElement>(`[data-task-id="${id}"]`);

  const stop = (id: number) => {
    const flight = mapFlight.get(id);
    if (!flight) {
      return;
    }
    clearTimeout(flight.timer);
    cancelAnimationFrame(flight.frameId || 0);
    flight.copy.remove();
    mapFlight.delete(id);
    getCard(id)?.style.removeProperty("visibility");
  };

  const stopAll = () => {
    Array.from(mapFlight.keys()).forEach(stop);
  };

  const fly = (id: number, flight: Flight, isBackHome = false) => {
    clearTimeout(flight.timer);
    cancelAnimationFrame(flight.frameId || 0);
    mapFlight.set(id, flight);

    const card = getCard(id);
    if (!card) {
      stop(id);
      return;
    }
    card.style.visibility = "hidden";
    const { copy, isDrop } = flight;
    const start = { left: flight.left, top: flight.top, tilt: flight.tilt };
    const target = card.getBoundingClientRect();
    const distance = Math.hypot(
      target.left - start.left,
      target.top - start.top,
    );
    const duration = isDrop
      ? Math.min(300, 170 + distance * 0.3)
      : Math.min(680, 380 + distance * 0.35);
    const startTime = performance.now();

    const draw = (now: number) => {
      if (!card.isConnected) {
        stop(id);
        return;
      }
      const progress = Math.min(1, Math.max(0, (now - startTime) / duration));
      const eased = isDrop ? easeOut(progress) : easeInOut(progress);
      const lift = isDrop ? 0 : Math.sin(progress * Math.PI);
      const scale = isDrop
        ? DRAG_SCALE - (DRAG_SCALE - 1) * eased
        : 1 + lift * 0.05;
      // read again in every frame: the real card can still move, for example
      // when another card comes in above it
      const { left, top } = card.getBoundingClientRect();

      flight.left = start.left + (left - start.left) * eased;
      flight.top = start.top + (top - start.top) * eased - lift * FLY_HEIGHT;
      flight.tilt =
        start.tilt * (1 - eased) +
        lift * FLY_TILT * (left < start.left ? -1 : 1);
      copy.style.transform = getTransform(flight, scale);
      copy.style.boxShadow = `0 ${4 + lift * 16}px ${10 + lift * 30}px rgba(0, 0, 0, ${0.12 + lift * 0.28})`;

      if (progress < 1) {
        flight.frameId = requestAnimationFrame(draw);
        return;
      }
      stop(id);
      playLand(card);
      if (!isBackHome) {
        playArrive(card);
      }
    };
    flight.frameId = requestAnimationFrame(draw);
  };

  // the card has a new column: it flies there from its last place
  const move = (id: number, lastPlace?: CardPlace) => {
    const card = getCard(id);
    const flight = mapFlight.get(id);
    if (!card) {
      stop(id);
      return;
    }

    const { top, width, height } = card.getBoundingClientRect();
    if ((!flight && !lastPlace) || !isInView(card, top, height)) {
      stop(id);
      playArrive(card);
      return;
    }
    if (flight) {
      // it is already in the air: it goes on from there
      fly(id, flight);
      return;
    }
    if (lastPlace) {
      const copy = createCopy(card, width, lastPlace);
      boardRef.current?.parentElement?.append(copy);
      fly(id, { ...lastPlace, copy, isDrop: false });
    }
  };

  // called when the user drops a card. Not allowed: it flies back at once
  const drop = (id: number, place: CardPlace, isAllowed: boolean) => {
    const card = getCard(id);
    if (!card || !canAnimate()) {
      return;
    }

    stop(id);
    const copy = createCopy(card, card.offsetWidth, place, DRAG_SCALE);
    boardRef.current?.parentElement?.append(copy);
    card.style.visibility = "hidden";
    const flight: Flight = { ...place, copy, isDrop: true };
    if (!isAllowed) {
      fly(id, flight, true);
      return;
    }
    flight.timer = setTimeout(() => fly(id, flight, true), DROP_WAIT_MS);
    mapFlight.set(id, flight);
  };

  return { move, drop, stopAll };
};
