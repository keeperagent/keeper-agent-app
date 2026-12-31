import { RefObject, useEffect, useRef } from "react";
import {
  getViewportForBounds,
  type Node,
  type ReactFlowInstance,
  type Viewport,
} from "@xyflow/react";
import { isMotionReduced } from "@/service/bendingEdge";
import { checkSameView, getViewBesidePanel } from "./coveredView";
import { easePanelSlide, PANEL_SLIDE_MS } from "./useAgentPanelMotion";

const REFIT_DELAY_MS = 50;
const MIN_FIT_ZOOM = 0.5;
const MAX_FIT_ZOOM = 0.95;
const FIT_PADDING = 0.1;

type CanvasViewInput = {
  canvasRef: RefObject<HTMLDivElement>;
  reactFlowInstance: ReactFlowInstance | null;
  nodes: Node[];
  isPanelOpen: boolean;
  panelWidth: number;
};

type PanelView = {
  view: Viewport; // the view the app set. If it is another one now, the user moved it
  viewBefore: Viewport | null; // to go back to. Null after a refit: then fit again
};

/**
 * Which part of the workflow the user sees.
 *   refitCanvas()     shows the whole workflow, e.g. after another one was opened
 *   the panel opens   moves only what the panel would cover, see coveredView.ts
 *   the panel closes  goes back, but keeps the view when the user moved it
 */
export const useCanvasView = (input: CanvasViewInput) => {
  const { canvasRef, reactFlowInstance, nodes, isPanelOpen, panelWidth } =
    input;
  const refitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelViewRef = useRef<PanelView | null>(null);
  const lastMoveRef = useRef<{ view: Viewport; endsAt: number } | null>(null);

  const refitCanvas = () => {
    clearTimeout(refitTimeoutRef.current || undefined);
    refitTimeoutRef.current = setTimeout(async () => {
      await reactFlowInstance?.fitView({ maxZoom: MAX_FIT_ZOOM });
      lastMoveRef.current = null;
      if (reactFlowInstance && panelViewRef.current) {
        panelViewRef.current = {
          view: reactFlowInstance.getViewport(),
          viewBefore: null,
        };
      }
    }, REFIT_DELAY_MS);
  };

  const moveView = (view: Viewport) => {
    clearTimeout(refitTimeoutRef.current || undefined);
    const duration = isMotionReduced() ? 0 : PANEL_SLIDE_MS;
    lastMoveRef.current = { view, endsAt: Date.now() + duration };
    reactFlowInstance?.setViewport(view, {
      duration,
      ease: easePanelSlide,
      interpolate: "linear",
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const splitter = canvas?.closest(".editor-splitter");
    if (!reactFlowInstance || !canvas || !splitter || nodes.length === 0) {
      return;
    }
    const lastMove = lastMoveRef.current;
    const view =
      lastMove && Date.now() < lastMove.endsAt
        ? lastMove.view
        : reactFlowInstance.getViewport();
    const fullWidth = splitter.clientWidth;
    const height = canvas.clientHeight;

    if (isPanelOpen) {
      const nextView = getViewBesidePanel(
        nodes,
        view,
        { width: fullWidth, height },
        fullWidth - panelWidth,
      );
      panelViewRef.current = { view: nextView, viewBefore: view };
      if (!checkSameView(view, nextView)) {
        moveView(nextView);
      }
      return;
    }

    const panelView = panelViewRef.current;
    panelViewRef.current = null;
    if (!panelView || !checkSameView(view, panelView.view)) {
      return;
    }
    const nextView =
      panelView.viewBefore ||
      getViewportForBounds(
        reactFlowInstance.getNodesBounds(nodes),
        fullWidth,
        height,
        MIN_FIT_ZOOM,
        MAX_FIT_ZOOM,
        FIT_PADDING,
      );
    if (!checkSameView(view, nextView)) {
      moveView(nextView);
    }
  }, [isPanelOpen]);

  useEffect(() => {
    return () => {
      clearTimeout(refitTimeoutRef.current || undefined);
    };
  }, []);

  return { refitCanvas };
};
