import { MutableRefObject, useEffect, useRef } from "react";
import { Graph } from "@cosmos.gl/graph";
import { MESSAGE } from "@/electron/constant";
import { ILayoutNode } from "../utils/layout";

type IParams = {
  graphRef: MutableRefObject<Graph | null>;
  baseColorsRef: MutableRefObject<Float32Array | null>;
  layoutNodesRef: MutableRefObject<ILayoutNode[]>;
};

// Flashes the affected nodes white, then fades them back to their base
// color, whenever the main process reports an agent task being assigned or
// finished — a lightweight "something just happened here" cue.
export const useAgentTaskPulse = ({
  graphRef,
  baseColorsRef,
  layoutNodesRef,
}: IParams) => {
  const pulseTimeoutsRef = useRef<
    Record<string, ReturnType<typeof setTimeout>>
  >({});

  useEffect(() => {
    const PULSE_FLASH_RGBA: [number, number, number, number] = [1, 1, 1, 1];
    const PULSE_FLASH_MS = 200;
    const PULSE_FADE_MS = 900;

    const pulseNodes = (graphNodeIds: string[]) => {
      const graph = graphRef.current;
      const baseColors = baseColorsRef.current;
      if (!graph || !baseColors) {
        return;
      }
      const indices = graphNodeIds
        .map((id) => layoutNodesRef.current.findIndex((node) => node.id === id))
        .filter((index) => index !== -1);
      if (indices.length === 0) {
        return;
      }

      const flashColors = new Float32Array(baseColors);
      indices.forEach((index) => {
        flashColors[index * 4] = PULSE_FLASH_RGBA[0];
        flashColors[index * 4 + 1] = PULSE_FLASH_RGBA[1];
        flashColors[index * 4 + 2] = PULSE_FLASH_RGBA[2];
        flashColors[index * 4 + 3] = PULSE_FLASH_RGBA[3];
      });
      graph.setPointColors(flashColors);
      graph.render(undefined, PULSE_FLASH_MS);

      const fadeKey = graphNodeIds.join("|");
      if (pulseTimeoutsRef.current[fadeKey]) {
        clearTimeout(pulseTimeoutsRef.current[fadeKey]);
      }
      pulseTimeoutsRef.current[fadeKey] = setTimeout(() => {
        delete pulseTimeoutsRef.current[fadeKey];
        const currentBaseColors = baseColorsRef.current;
        if (!graphRef.current || !currentBaseColors) {
          return;
        }
        graphRef.current.setPointColors(currentBaseColors);
        graphRef.current.render(undefined, PULSE_FADE_MS);
      }, PULSE_FLASH_MS);
    };

    const onTaskEvent = (
      _event: unknown,
      payload?: { taskId?: number; agentId?: number },
    ) => {
      if (!payload?.taskId) {
        return;
      }
      const graphNodeIds = [`AGENT_TASK:${payload.taskId}`];
      if (payload.agentId) {
        graphNodeIds.push(`AGENT:${payload.agentId}`);
      }
      pulseNodes(graphNodeIds);
    };

    const unsubscribeAssigned = window?.electron?.on(
      MESSAGE.AGENT_TASK_ASSIGNED,
      onTaskEvent,
    );
    const unsubscribeFinished = window?.electron?.on(
      MESSAGE.AGENT_TASK_FINISHED,
      onTaskEvent,
    );

    return () => {
      unsubscribeAssigned?.();
      unsubscribeFinished?.();
      Object.values(pulseTimeoutsRef.current).forEach((timeoutId) =>
        clearTimeout(timeoutId),
      );
      pulseTimeoutsRef.current = {};
    };
  }, []);
};
