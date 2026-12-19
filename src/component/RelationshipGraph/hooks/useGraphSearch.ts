import { MutableRefObject, useEffect, useRef } from "react";
import { Graph } from "@cosmos.gl/graph";
import { nodeMatchesSearch } from "../utils/graphNode";
import { ILayoutNode } from "../utils/layout";

const SEARCH_FOCUS_ZOOM_RATIO = 4;
const SEARCH_CAMERA_DURATION_MS = 700;
const SEARCH_FIT_PADDING = 0.15;
const SEARCH_PULSE_MS = 1800;
const SEARCH_DEBOUNCE_MS = 400;

type IParams = {
  graphRef: MutableRefObject<Graph | null>;
  layoutNodesRef: MutableRefObject<ILayoutNode[]>;
  baseZoomLevelRef: MutableRefObject<number | null>;
  searchText: string;
  activeCategories: Record<string, boolean>;
  isLightMode: boolean;
  finishIntro: () => void;
  onSelectNode: (nodeId: string) => void;
};

export const useGraphSearch = ({
  graphRef,
  layoutNodesRef,
  baseZoomLevelRef,
  searchText,
  activeCategories,
  isLightMode,
  finishIntro,
  onSelectNode,
}: IParams) => {
  const searchPulseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const findSearchMatchIndices = (): number[] => {
    const normalizedQuery = searchText.trim().toLowerCase();
    if (!normalizedQuery) {
      return [];
    }
    const matchIndices: number[] = [];
    layoutNodesRef.current.forEach((node, index) => {
      if (
        activeCategories[node.type] &&
        nodeMatchesSearch(node, normalizedQuery)
      ) {
        matchIndices.push(index);
      }
    });
    return matchIndices;
  };

  const pulseSearchMatches = (graph: Graph, matchIndices: number[]) => {
    if (searchPulseTimeoutRef.current) {
      clearTimeout(searchPulseTimeoutRef.current);
    }
    graph.setConfigPartial({
      outlinedPointIndices: matchIndices,
      outlinedPointRingColor: isLightMode ? "#333333" : "#ffffff",
    });
    searchPulseTimeoutRef.current = setTimeout(() => {
      searchPulseTimeoutRef.current = null;
      graphRef.current?.setConfigPartial({ outlinedPointIndices: undefined });
    }, SEARCH_PULSE_MS);
  };

  const focusSearchMatches = (shouldSelect: boolean) => {
    const graph = graphRef.current;
    const matchIndices = findSearchMatchIndices();
    if (!graph || matchIndices.length === 0) {
      return;
    }
    // the camera move needs points at their final positions
    finishIntro();
    if (matchIndices.length === 1) {
      const matchIndex = matchIndices[0];
      const baseZoomLevel = baseZoomLevelRef.current || graph.getZoomLevel();
      const targetZoomLevel = Math.max(
        graph.getZoomLevel(),
        baseZoomLevel * SEARCH_FOCUS_ZOOM_RATIO,
      );
      graph.zoomToPointByIndex(
        matchIndex,
        SEARCH_CAMERA_DURATION_MS,
        targetZoomLevel,
      );
      if (shouldSelect) {
        onSelectNode(layoutNodesRef.current[matchIndex].id);
      }
    } else {
      graph.fitViewByPointIndices(
        matchIndices,
        SEARCH_CAMERA_DURATION_MS,
        SEARCH_FIT_PADDING,
      );
    }
    pulseSearchMatches(graph, matchIndices);
  };

  useEffect(() => {
    const debounceTimeout = setTimeout(() => {
      focusSearchMatches(false);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(debounceTimeout);
  }, [searchText, activeCategories]);

  useEffect(
    () => () => {
      if (searchPulseTimeoutRef.current) {
        clearTimeout(searchPulseTimeoutRef.current);
      }
    },
    [],
  );

  const onSearchEnter = () => focusSearchMatches(true);

  return { onSearchEnter };
};
