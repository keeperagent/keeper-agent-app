import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { IAgentTask, IAgentTaskBoard, IAgentTaskFilter } from "@/electron/type";
import {
  canAnimate,
  playAppear,
  playDelete,
  playNew,
  playSlide,
  stopSlide,
} from "./animation";
import { CardPlace, createCopy, createFlight, isInView } from "./flight";
import { getBoardChange } from "./util";

// more changes at once: the cards just switch
const MAX_CHANGE = 5;
const MAX_FIRST_CARD = 7;

// where a card was after the last change, "top" is in px from the top of its column
type LastCard = { card: HTMLElement; body: HTMLElement; top: number } & Pick<
  DOMRect,
  "left" | "width" | "height"
>;

const getMapCard = (board: HTMLElement | null): Map<number, LastCard> => {
  const mapCard = new Map<number, LastCard>();
  board?.querySelectorAll<HTMLElement>(".column-body").forEach((body) => {
    body.querySelectorAll<HTMLElement>("[data-task-id]").forEach((card) => {
      mapCard.set(Number(card.dataset.taskId), {
        card,
        body,
        top: card.offsetTop - body.offsetTop,
        left: card.offsetLeft - body.offsetLeft,
        width: card.offsetWidth,
        height: card.offsetHeight,
      });
    });
  });
  return mapCard;
};

// the place on the screen, or nothing when the card was scrolled out of view
const getLastPlace = (lastCard?: LastCard): CardPlace | undefined => {
  if (!lastCard) {
    return undefined;
  }
  const { body, top, left, height } = lastCard;
  const bodyRect = body.getBoundingClientRect();
  const topInView = top - body.scrollTop;
  if (topInView + height <= 0 || topInView >= bodyRect.height) {
    return undefined;
  }
  return {
    left: bodyRect.left + left,
    top: bodyRect.top + topInView,
    tilt: 0,
  };
};

const findTask = (board: IAgentTaskBoard, id: number): IAgentTask | undefined =>
  Object.values(board.column)
    .flatMap((column) => column?.listTask || [])
    .find((task) => task.id === id);

const playFirstLoad = (board: HTMLElement | null) => {
  board?.querySelectorAll(".column-body").forEach((body) => {
    Array.from(body.querySelectorAll<HTMLElement>("[data-task-id]"))
      .slice(0, MAX_FIRST_CARD)
      .forEach((card, index) => playAppear(card, index));
  });
};

// the other cards make room, or close the gap
const slideCards = (
  mapLastCard: Map<number, LastCard>,
  mapCard: Map<number, LastCard>,
) => {
  mapCard.forEach(({ card, body, top }, id) => {
    const lastCard = mapLastCard.get(id);
    // while scrolled, the browser already keeps the cards in place
    if (!lastCard || lastCard.body !== body || body.scrollTop > 0) {
      return;
    }
    // it can still be sliding, then it goes on from where it is now
    const topBefore = card.getBoundingClientRect().top;
    stopSlide(card);
    const topAfter = card.getBoundingClientRect().top;
    const distance = lastCard.top - top + topBefore - topAfter;
    if (
      Math.abs(distance) >= 1 &&
      isInView(card, topAfter + distance, card.offsetHeight)
    ) {
      playSlide(card, distance);
    }
  });
};

/**
 * Plays the moves of the cards when the board changes. For example, an agent
 * starts a task: its card flies from "To do" to "In progress".
 * It remembers the place of each card, to know where the card comes from.
 */
export const useBoardMotion = (
  taskBoard: IAgentTaskBoard,
  filter: IAgentTaskFilter,
) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const [flight] = useState(() => createFlight(boardRef));
  const mapCardRef = useRef<Map<number, LastCard>>(new Map());
  const lastBoardRef = useRef(taskBoard);
  const isFilterChangedRef = useRef(false);
  // the task the user just duplicated, its copy comes out of this card
  const duplicatedTaskRef = useRef<IAgentTask>();

  const addCard = (
    id: number,
    mapLastCard: Map<number, LastCard>,
    card?: HTMLElement,
  ) => {
    const duplicatedTask = duplicatedTaskRef.current;
    if (
      duplicatedTask &&
      findTask(taskBoard, id)?.title === duplicatedTask.title
    ) {
      duplicatedTaskRef.current = undefined;
      const sourcePlace = getLastPlace(mapLastCard.get(duplicatedTask.id!));
      if (sourcePlace) {
        flight.move(id, sourcePlace);
        return;
      }
    }
    if (card) {
      playNew(card);
    }
  };

  useLayoutEffect(() => {
    isFilterChangedRef.current = true;
  }, [filter]);

  useLayoutEffect(() => {
    const lastBoard = lastBoardRef.current;
    const mapLastCard = mapCardRef.current;
    const mapCard = getMapCard(boardRef.current);
    lastBoardRef.current = taskBoard;
    mapCardRef.current = mapCard;
    // the page just opened, the cards are already there
    if (lastBoard === taskBoard) {
      return;
    }

    const isFiltering = isFilterChangedRef.current;
    isFilterChangedRef.current = false;
    const isFirstLoad = Object.keys(lastBoard.column).length === 0;
    if (isFirstLoad && canAnimate()) {
      playFirstLoad(boardRef.current);
      return;
    }

    const change = getBoardChange(lastBoard, taskBoard);
    const { listMovedId, listNewId, listDeletedId } = change;
    const totalChange =
      listMovedId.length + listNewId.length + listDeletedId.length;
    if (isFiltering || totalChange > MAX_CHANGE || !canAnimate()) {
      flight.stopAll();
      return;
    }

    listDeletedId.forEach((id) => {
      const lastCard = mapLastCard.get(id);
      const place = getLastPlace(lastCard);
      if (lastCard && place) {
        const copy = createCopy(lastCard.card, lastCard.width, place);
        boardRef.current?.parentElement?.append(copy);
        playDelete(copy);
      }
    });
    slideCards(mapLastCard, mapCard);
    listMovedId.forEach((id) =>
      flight.move(id, getLastPlace(mapLastCard.get(id))),
    );
    listNewId.forEach((id) => addCard(id, mapLastCard, mapCard.get(id)?.card));
  }, [taskBoard]);

  useEffect(() => flight.stopAll, []);

  const markDuplicate = (id: number) => {
    duplicatedTaskRef.current = findTask(taskBoard, id);
  };

  return { boardRef, dropCard: flight.drop, markDuplicate };
};
