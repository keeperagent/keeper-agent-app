import { MutableRefObject, useEffect, useRef, useState } from "react";
import { Graph } from "@cosmos.gl/graph";
import {
  IIntroModel,
  INTRO_DURATION_MS,
  writeIntroFrame,
} from "../utils/introAnimation";

type IParams = {
  graphRef: MutableRefObject<Graph | null>;
  containerRef: MutableRefObject<HTMLDivElement | null>;
};

export const prefersReducedMotion = (): boolean =>
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

export const useIntroAnimation = ({ graphRef, containerRef }: IParams) => {
  const [isIntroPlaying, setIsIntroPlaying] = useState(false);
  const animationFrameIdRef = useRef(0);
  const finishIntroRef = useRef<(() => void) | null>(null);

  const stopIntro = () => {
    cancelAnimationFrame(animationFrameIdRef.current);
    animationFrameIdRef.current = 0;
    finishIntroRef.current = null;
    setIsIntroPlaying(false);
  };

  const finishIntro = () => {
    finishIntroRef.current?.();
  };

  const playIntro = (introModel: IIntroModel, onFinished: () => void) => {
    stopIntro();
    const frameBuffer = new Float32Array(introModel.finalPositions.length);
    let startedAt = 0;

    const finish = () => {
      stopIntro();
      const graph = graphRef.current;
      if (graph) {
        graph.setPointPositions(introModel.finalPositions, true);
        graph.render(undefined, 0);
      }
      onFinished();
    };
    finishIntroRef.current = finish;

    const onAnimationFrame = (now: number) => {
      const graph = graphRef.current;
      if (!graph) {
        stopIntro();
        return;
      }
      if (startedAt === 0) {
        startedAt = now;
      }
      const progress = (now - startedAt) / INTRO_DURATION_MS;
      if (progress >= 1) {
        finish();
        return;
      }
      writeIntroFrame(introModel, progress, frameBuffer);
      graph.setPointPositions(frameBuffer, true);
      graph.render(undefined, 0);
      animationFrameIdRef.current = requestAnimationFrame(onAnimationFrame);
    };

    setIsIntroPlaying(true);
    animationFrameIdRef.current = requestAnimationFrame(onAnimationFrame);
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return () => {};
    }
    const onUserInput = () => finishIntro();
    container.addEventListener("pointerdown", onUserInput);
    container.addEventListener("wheel", onUserInput, { passive: true });
    return () => {
      container.removeEventListener("pointerdown", onUserInput);
      container.removeEventListener("wheel", onUserInput);
      stopIntro();
    };
  }, []);

  return { isIntroPlaying, playIntro, finishIntro, stopIntro };
};
