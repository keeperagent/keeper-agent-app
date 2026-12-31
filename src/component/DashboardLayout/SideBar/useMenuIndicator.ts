import {
  MouseEvent,
  RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import gsap from "gsap";

// The sidebar's two moving highlights, shared by all items: a pill that
// stretches and springs to the active item, and a faint ghost pill that
// follows the cursor.

const LEADING_DURATION = 0.28;
const TRAILING_DURATION = 0.42;
const TRAILING_DELAY = 0.07;
const SETTLE_EASE = "back.out(1.7)";
// the ghost: the same motion, quicker, so it keeps up with the cursor
const GHOST_LEADING_DURATION = 0.18;
const GHOST_TRAILING_DURATION = 0.28;
const GHOST_TRAILING_DELAY = 0.04;
const GHOST_SETTLE_EASE = "back.out(1.4)";
const GHOST_OPACITY = 0.28;
const GHOST_FADE_DURATION = 0.15;
// the longest the pill may stretch, in item heights: on a far jump it
// travels as a short drop instead of covering every item in between
const MAX_STRETCH_RATIO = 1.5;
// the icon pop and label nudge, when the pill lands
const POP_AT = 0.22;
const POP_SCALE = 1.15;
const POP_DURATION = 0.13;
const LABEL_NUDGE_X = 2;
// speed by distance: the move's timings are scaled by how many items it
// crosses, so a step to the next item is quick and a far jump travels
const SPEED_BASE_SCALE = 0.7;
const SPEED_SCALE_PER_ITEM = 0.06;
const SPEED_MAX_SCALE = 1.2;

type Edges = { top: number; bottom: number; isMovingDown?: boolean };

type Box = { top: number; height: number; left: number; width: number };

type Motion = {
  leading: number;
  trailing: number;
  delay: number;
  ease: string;
};

// how long this move takes, relative to the base timings
const getSpeedScale = (distance: number, itemHeight: number): number => {
  const itemsCrossed = itemHeight > 0 ? Math.abs(distance) / itemHeight : 1;
  return Math.min(
    SPEED_MAX_SCALE,
    SPEED_BASE_SCALE + itemsCrossed * SPEED_SCALE_PER_ITEM,
  );
};

const scaleMotion = (motion: Motion, scale: number): Motion => ({
  ...motion,
  leading: motion.leading * scale,
  trailing: motion.trailing * scale,
  delay: motion.delay * scale,
});

const PILL_MOTION: Motion = {
  leading: LEADING_DURATION,
  trailing: TRAILING_DURATION,
  delay: TRAILING_DELAY,
  ease: SETTLE_EASE,
};

const GHOST_MOTION: Motion = {
  leading: GHOST_LEADING_DURATION,
  trailing: GHOST_TRAILING_DURATION,
  delay: GHOST_TRAILING_DELAY,
  ease: GHOST_SETTLE_EASE,
};

export type MenuIndicatorRefs = {
  menuRef: RefObject<HTMLElement>;
  indicatorRef: RefObject<HTMLElement>;
  ghostRef: RefObject<HTMLElement>;
};

// an item's box, relative to the menu list (the highlights' parent)
const measureItem = (menu: HTMLElement, item: HTMLElement): Box => {
  const menuBox = menu.getBoundingClientRect();
  const itemBox = item.getBoundingClientRect();
  return {
    top: itemBox.top - menuBox.top + menu.scrollTop,
    height: itemBox.height,
    left: itemBox.left - menuBox.left,
    width: itemBox.width,
  };
};

const findActiveItem = (menu: HTMLElement): HTMLElement | null =>
  menu.querySelector<HTMLElement>(".menu-item-wrapper.active .menu-item");

const toEdges = (box: Box): Edges => ({
  top: box.top,
  bottom: box.top + box.height,
});

// the trailing edge never falls more than maxLength behind the leading one
const limitStretch = (edges: Edges, maxLength: number): Edges => {
  if (edges.bottom - edges.top <= maxLength) {
    return edges;
  }
  if (edges.isMovingDown) {
    return { ...edges, top: edges.bottom - maxLength };
  }
  return { ...edges, bottom: edges.top + maxLength };
};

// the pill's edges on the way, drawn with the stretch limited
const drawStretch = (element: HTMLElement, edges: Edges, maxLength: number) => {
  drawEdges(element, limitStretch(edges, maxLength));
};

const drawEdges = (element: HTMLElement, edges: Edges) => {
  element.style.top = `${edges.top}px`;
  element.style.height = `${Math.max(0, edges.bottom - edges.top)}px`;
};

// the stretching move of a pill from its edges to the target's
const addStretch = (
  timeline: gsap.core.Timeline,
  edges: Edges,
  target: Edges,
  motion: Motion,
) => {
  const isMovingDown = target.top > edges.top;
  const leadingEdge = isMovingDown ? "bottom" : "top";
  const trailingEdge = isMovingDown ? "top" : "bottom";
  timeline
    .to(
      edges,
      {
        [leadingEdge]: target[leadingEdge],
        duration: motion.leading,
        ease: "power3.out",
      },
      0,
    )
    .to(
      edges,
      {
        [trailingEdge]: target[trailingEdge],
        duration: motion.trailing,
        ease: motion.ease,
      },
      motion.delay,
    );
};

/**
 * Not with gsap: the CSS of a closed sidebar makes the labels small, and gsap
 * would save that size on the label. It stays small when the sidebar opens again
 */
const nudgeLabel = (label: Element) => {
  label.animate(
    [
      { transform: "none" },
      { transform: `translateX(${LABEL_NUDGE_X}px)` },
      { transform: "none" },
    ],
    { duration: POP_DURATION * 2 * 1000, easing: "ease-in-out" },
  );
};

const addLandingPop = (
  timeline: gsap.core.Timeline,
  item: HTMLElement,
  popAt: number,
) => {
  const icon = item.querySelector(".menu-item__icon");
  const label = item.querySelector(".menu-item__label");
  if (icon) {
    timeline.to(
      icon,
      {
        scale: POP_SCALE,
        duration: POP_DURATION,
        ease: "sine.out",
        yoyo: true,
        repeat: 1,
        clearProps: "transform",
      },
      popAt,
    );
  }
  if (label) {
    timeline.call(() => nudgeLabel(label), [], popAt);
  }
};

export const useMenuIndicator = (
  refs: MenuIndicatorRefs,
  pathname: string,
  isSidebarOpen: boolean,
) => {
  const { menuRef, indicatorRef, ghostRef } = refs;
  const edgesRef = useRef<Edges | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const ghostEdgesRef = useRef<Edges | null>(null);
  const ghostTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const hoveredItemRef = useRef<HTMLElement | null>(null);

  // jump without motion: first paint, sidebar open/close, window resize
  const snapToActive = () => {
    const menu = menuRef.current;
    const indicator = indicatorRef.current;
    if (!menu || !indicator) {
      return;
    }

    const activeItem = findActiveItem(menu);
    if (!activeItem) {
      indicator.style.opacity = "0";
      edgesRef.current = null;
      return;
    }

    const box = measureItem(menu, activeItem);
    indicator.style.opacity = "1";
    indicator.style.left = `${box.left}px`;
    indicator.style.width = `${box.width}px`;
    // mid-move (an item's padding transition resizes it): keep the motion,
    // only the width follows
    if (timelineRef.current?.isActive()) {
      return;
    }
    const edges = toEdges(box);
    edgesRef.current = edges;
    drawEdges(indicator, edges);
  };

  const hideGhost = () => {
    const ghost = ghostRef.current;
    hoveredItemRef.current = null;
    if (!ghost || !ghostEdgesRef.current) {
      return;
    }

    ghostTimelineRef.current?.kill();
    ghostTimelineRef.current = null;
    ghostEdgesRef.current = null;
    gsap.to(ghost, { opacity: 0, duration: GHOST_FADE_DURATION });
  };

  // the ghost goes to the item under the cursor (not to the active one: the
  // real pill is already there)
  const onMouseOver = (event: MouseEvent<HTMLElement>) => {
    const menu = menuRef.current;
    const ghost = ghostRef.current;
    if (!menu || !ghost) {
      return;
    }

    const wrapper = (event.target as HTMLElement).closest<HTMLElement>(
      ".menu-item-wrapper",
    );
    const item = wrapper?.querySelector<HTMLElement>(".menu-item") || null;
    if (!wrapper || !item || item === hoveredItemRef.current) {
      return;
    }
    if (wrapper.classList.contains("active")) {
      hideGhost();
      return;
    }

    hoveredItemRef.current = item;
    const box = measureItem(menu, item);
    const target = toEdges(box);
    const from = ghostEdgesRef.current;
    ghostTimelineRef.current?.kill();
    const indicator = indicatorRef.current;
    if (indicator && edgesRef.current) {
      ghost.style.left = indicator.style.left;
      ghost.style.width = indicator.style.width;
    } else {
      ghost.style.left = `${box.left}px`;
      ghost.style.width = `${box.width}px`;
    }
    if (!from) {
      // first item hovered: fade in there
      ghostEdgesRef.current = target;
      drawEdges(ghost, target);
      gsap.to(ghost, {
        opacity: GHOST_OPACITY,
        duration: GHOST_FADE_DURATION,
      });
      return;
    }
    const edges = { ...from, isMovingDown: target.top > from.top };
    ghostEdgesRef.current = edges;
    const ghostMaxLength = box.height * MAX_STRETCH_RATIO;
    gsap.to(ghost, { opacity: GHOST_OPACITY, duration: GHOST_FADE_DURATION });
    const timeline = gsap.timeline({
      onUpdate: () => drawStretch(ghost, edges, ghostMaxLength),
    });
    addStretch(timeline, edges, target, GHOST_MOTION);
    ghostTimelineRef.current = timeline;
  };

  const onMouseLeave = () => {
    hideGhost();
  };

  // the move to a newly selected item
  useLayoutEffect(() => {
    const menu = menuRef.current;
    const indicator = indicatorRef.current;
    if (!menu || !indicator) {
      return;
    }

    // the cursor is on the new active item: the real pill takes over
    hideGhost();
    const activeItem = findActiveItem(menu);
    const from = edgesRef.current;
    if (!activeItem || !from) {
      snapToActive();
      return;
    }

    const box = measureItem(menu, activeItem);
    const target = toEdges(box);
    if (target.top === from.top && target.bottom === from.bottom) {
      return;
    }
    indicator.style.opacity = "1";
    indicator.style.left = `${box.left}px`;
    indicator.style.width = `${box.width}px`;
    // a click during the last move: drop any half-done pop
    timelineRef.current?.kill();
    gsap.set(menu.querySelectorAll(".menu-item__icon"), {
      clearProps: "transform",
    });
    const edges = { ...from, isMovingDown: target.top > from.top };
    edgesRef.current = edges;
    const maxLength = box.height * MAX_STRETCH_RATIO;

    const timeline = gsap.timeline({
      onUpdate: () => drawStretch(indicator, edges, maxLength),
      // settle on the final box: an item's padding may have changed meanwhile
      onComplete: snapToActive,
    });
    timelineRef.current = timeline;
    const speedScale = getSpeedScale(target.top - from.top, box.height);
    const motion = scaleMotion(PILL_MOTION, speedScale);
    addStretch(timeline, edges, target, motion);
    addLandingPop(timeline, activeItem, POP_AT * speedScale);
  }, [pathname]);

  // the item boxes change size when the sidebar opens or closes (its items
  // animate their padding) and with the window: follow without motion
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) {
      return;
    }
    hideGhost();
    snapToActive();
    const observer = new ResizeObserver(() => snapToActive());
    menu
      .querySelectorAll(".menu-item")
      .forEach((item) => observer.observe(item));
    observer.observe(menu);
    return () => {
      observer.disconnect();
      timelineRef.current?.kill();
      ghostTimelineRef.current?.kill();
    };
  }, [isSidebarOpen]);

  return { onMouseOver, onMouseLeave };
};
