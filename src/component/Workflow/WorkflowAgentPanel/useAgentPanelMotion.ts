import { RefObject, useLayoutEffect, useRef } from "react";
import { bendEdge, isMotionReduced } from "@/service/bendingEdge";

export const PANEL_SLIDE_MS = 450;
const SLIDE_END_MARGIN_MS = 50;
export const PANEL_SLIDE_EASING = "cubic-bezier(0.37, 0, 0.63, 1)";
export const easePanelSlide = (time: number): number =>
  (1 - Math.cos(Math.PI * time)) / 2;

// softer and slower than the sidebar, because this panel is much bigger
const BEND_RATIO = 0.3;
const SPRING_STIFFNESS = 200;
const SPRING_DAMPING = 15;

/**
 * Opens and closes the agent panel with a slide, and its left edge bends.
 * The slide itself is in the CSS of the page, with two classes on the splitter:
 *   "sliding"   the panel moves, the resize handle is off
 *   "bending"   the edge still swings a bit longer, the handle works again
 */
export const useAgentPanelMotion = (
  edgeRef: RefObject<SVGSVGElement>,
  isPanelOpen: boolean,
) => {
  const lastIsOpenRef = useRef(isPanelOpen);

  useLayoutEffect(() => {
    const edge = edgeRef.current;
    const splitter = edge?.closest<HTMLElement>(".editor-splitter");
    const panel = edge?.parentElement;
    const isChanged = lastIsOpenRef.current !== isPanelOpen;
    lastIsOpenRef.current = isPanelOpen;
    if (!edge || !splitter || !panel || !isChanged || isMotionReduced()) {
      return;
    }

    // before bendEdge(), which measures where the panel is
    splitter.classList.add("sliding");
    const slideTimeout = setTimeout(() => {
      splitter.classList.remove("sliding");
    }, PANEL_SLIDE_MS + SLIDE_END_MARGIN_MS);

    const stopBend = bendEdge({
      host: splitter,
      edge,
      getEdgeX: () => panel.getBoundingClientRect().left,
      insideX: 1,
      bendRatio: BEND_RATIO,
      stiffness: SPRING_STIFFNESS,
      damping: SPRING_DAMPING,
    });

    // the user resizes the panel: the edge must follow the mouse, not swing
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest(".ant-splitter-bar")) {
        stopBend();
      }
    };
    splitter.addEventListener("pointerdown", onPointerDown, true);

    return () => {
      clearTimeout(slideTimeout);
      splitter.classList.remove("sliding");
      splitter.removeEventListener("pointerdown", onPointerDown, true);
      stopBend();
    };
  }, [isPanelOpen]);
};
