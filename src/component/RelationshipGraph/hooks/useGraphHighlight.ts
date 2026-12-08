import { MutableRefObject, useEffect } from "react";
import { Graph } from "@cosmos.gl/graph";
import { IGraphEdge, IGraphNode } from "@/electron/type";
import { CATEGORY_LIST } from "../constant";
import { displayLabel } from "../utils/graphNode";
import { expandFocusIds, ILayoutNode } from "../utils/layout";

type IParams = {
  graphRef: MutableRefObject<Graph | null>;
  layoutNodesRef: MutableRefObject<ILayoutNode[]>;
  activeCategories: Record<string, boolean>;
  searchText: string;
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  nodes: IGraphNode[];
  edges: IGraphEdge[];
};

// Drives the graph's highlighted-points/links config from the current
// search text, category filters, and hover/selection focus — anything not
// matching all three gets greyed out instead of hidden.
export const useGraphHighlight = ({
  graphRef,
  layoutNodesRef,
  activeCategories,
  searchText,
  selectedNodeId,
  hoveredNodeId,
  nodes,
  edges,
}: IParams) => {
  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) {
      return;
    }

    const normalizedSearch = searchText.trim().toLowerCase();
    const hasSearch = Boolean(normalizedSearch);
    const hasCategoryFilter = CATEGORY_LIST.some(
      (category) => !activeCategories[category.type],
    );
    const focusNodeId = hoveredNodeId || selectedNodeId;
    const focusIds = focusNodeId
      ? expandFocusIds(focusNodeId, nodes, edges)
      : null;

    const anyRestriction = hasSearch || hasCategoryFilter || Boolean(focusIds);
    if (!anyRestriction) {
      graph.setConfigPartial({
        highlightedPointIndices: undefined,
        highlightedLinkIndices: [],
      });
      return;
    }

    const visibleNodeIds = new Set<string>();
    layoutNodesRef.current.forEach((node) => {
      const categoryOn = activeCategories[node.type];
      const matchesSearch =
        !hasSearch ||
        displayLabel(node).toLowerCase().includes(normalizedSearch);
      const inFocus = !focusIds || focusIds.has(node.id);
      if (categoryOn && matchesSearch && inFocus) {
        visibleNodeIds.add(node.id);
      }
    });

    const highlightedPointIndices: number[] = [];
    layoutNodesRef.current.forEach((node, index) => {
      if (visibleNodeIds.has(node.id)) {
        highlightedPointIndices.push(index);
      }
    });

    const highlightedLinkIndices: number[] = [];
    edges.forEach((edge, index) => {
      if (visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)) {
        highlightedLinkIndices.push(index);
      }
    });

    graph.setConfigPartial({ highlightedPointIndices, highlightedLinkIndices });
  }, [
    activeCategories,
    searchText,
    selectedNodeId,
    hoveredNodeId,
    nodes,
    edges,
  ]);
};
