import { RefObject, useLayoutEffect, useRef } from "react";
import { bendEdge, isMotionReduced } from "@/service/bendingEdge";

// must match the wave delays of the labels in style.ts
const OPEN_STEP = 26;
const CLOSE_STEP = 16;
// closing: the icon pops when its label has arrived
const CLOSE_POP_DELAY = 110;
const POP_DURATION = 240;
const OPEN_POP_SCALE = 0.8;
const CLOSE_POP_SCALE = 1.32;

// how far the edge stays behind when the sidebar moves
const BEND_RATIO = 0.62;
const SPRING_STIFFNESS = 420;
const SPRING_DAMPING = 19;

type SidebarMotionRefs = {
  sidebarRef: RefObject<HTMLElement>;
  edgeRef: RefObject<SVGSVGElement>;
};

// the wave starts at the bottom, next to the open/close button
const setWaveOrder = (sidebar: HTMLElement) => {
  const parts = sidebar.querySelectorAll<HTMLElement>(
    ".menu-item-wrapper, .menu-section",
  );
  parts.forEach((part, index) => {
    part.style.setProperty("--wave-order", `${parts.length - 1 - index}`);
  });
};

const popIcons = (sidebar: HTMLElement, isSidebarOpen: boolean) => {
  const step = isSidebarOpen ? OPEN_STEP : CLOSE_STEP;
  const startDelay = isSidebarOpen ? 0 : CLOSE_POP_DELAY;
  const popScale = isSidebarOpen ? OPEN_POP_SCALE : CLOSE_POP_SCALE;

  sidebar
    .querySelectorAll<HTMLElement>(".menu-item-wrapper")
    .forEach((item) => {
      const order = Number(item.style.getPropertyValue("--wave-order"));
      item
        .querySelector(".menu-item__icon svg")
        ?.animate(
          [
            { transform: "scale(1)" },
            { transform: `scale(${popScale})`, offset: 0.4 },
            { transform: "scale(1)" },
          ],
          {
            duration: POP_DURATION,
            delay: startDelay + order * step,
            easing: "ease-out",
          },
        );
    });
};

export const useSidebarMotion = (
  refs: SidebarMotionRefs,
  isSidebarOpen: boolean,
) => {
  const { sidebarRef, edgeRef } = refs;
  const lastIsOpenRef = useRef(isSidebarOpen);

  useLayoutEffect(() => {
    if (sidebarRef.current) {
      setWaveOrder(sidebarRef.current);
    }
  }, []);

  useLayoutEffect(() => {
    const sidebar = sidebarRef.current;
    const edge = edgeRef.current;
    const isChanged = lastIsOpenRef.current !== isSidebarOpen;
    lastIsOpenRef.current = isSidebarOpen;
    if (!sidebar || !edge || !isChanged || isMotionReduced()) {
      return;
    }

    popIcons(sidebar, isSidebarOpen);
    return bendEdge({
      host: sidebar,
      edge,
      getEdgeX: () => sidebar.getBoundingClientRect().right,
      insideX: -1,
      bendRatio: BEND_RATIO,
      stiffness: SPRING_STIFFNESS,
      damping: SPRING_DAMPING,
    });
  }, [isSidebarOpen]);
};
