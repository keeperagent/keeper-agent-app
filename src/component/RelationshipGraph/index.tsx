import { useEffect, useMemo, useRef, useState } from "react";
import { Empty, Form, Spin } from "antd";
import { connect } from "react-redux";
import { Graph } from "@cosmos.gl/graph";
import { RootState } from "@/redux/store";
import {
  useGetCacheEncryptKey,
  useGetRelationshipGraph,
  useSetCacheEncryptKey,
  useTranslation,
} from "@/hook";
import { IGraphNode } from "@/electron/type";
import { PasswordInput, SearchInput } from "@/component/Input";
import { CATEGORY_LIST, ICategoryConfig } from "./constant";
import { Wrapper } from "./style";
import DetailPanel from "./DetailPanel";
import { legendSwatchBackground, nodeDisplayColor } from "./utils/color";
import {
  DEFAULT_ASPECT_STRETCH_X,
  IClusterAssignment,
  ILayoutNode,
  buildClusterAssignment,
  neighborIdsOf,
} from "./utils/layout";
import { buildHubIdByMemberId, computeGraphLayout } from "./utils/forceLayout";
import { displayLabel, nodeMatchesSearch } from "./utils/graphNode";
import { syncLabelPositions } from "./utils/labelPlacement";
import { buildGraphBuffers } from "./utils/graphBuffers";
import { useAgentTaskPulse } from "./hooks/useAgentTaskPulse";
import { useGraphHighlight } from "./hooks/useGraphHighlight";
import { useGraphSearch } from "./hooks/useGraphSearch";
import {
  prefersReducedMotion,
  useIntroAnimation,
} from "./hooks/useIntroAnimation";
import {
  IIntroModel,
  buildIntroModel,
  writeIntroFrame,
} from "./utils/introAnimation";

type IProps = { isLightMode: boolean };

const ENCRYPT_KEY_CACHE_ID = 0;
const MAX_ZOOM_POINT_SCALE = 3;
const MEMBER_LABEL_ZOOM_RATIO = 3;
const FOCUSED_LINK_ALPHA = 2;
const LABEL_HALO_LIGHT =
  "0 0 2px #ffffff, 0 0 3px #ffffff, 0 0 4px rgba(255, 255, 255, 0.9)";
const LABEL_HALO_DARK =
  "0 0 2px #121212, 0 0 3px #121212, 0 0 4px rgba(18, 18, 18, 0.9)";

const activeMapFromPredicate = (
  predicate: (category: ICategoryConfig) => boolean,
) => {
  const next: Record<string, boolean> = {};
  CATEGORY_LIST.forEach((category) => {
    next[category.type] = predicate(category);
  });
  return next;
};

const RelationshipGraph = ({ isLightMode }: IProps) => {
  const { translate } = useTranslation();
  const { relationshipGraph, loading, getRelationshipGraph } =
    useGetRelationshipGraph();
  const {
    getCacheEncryptKey,
    hasEncryptKey,
    cachedEncryptKey,
    loading: isGetCacheEncryptKeyLoading,
  } = useGetCacheEncryptKey();
  const { setCacheEncryptKey } = useSetCacheEncryptKey();
  const [encryptKeyInputValue, setEncryptKeyInputValue] = useState("");

  const [searchText, setSearchText] = useState("");
  const [isGraphSettled, setIsGraphSettled] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [isZoomedInEnough, setIsZoomedInEnough] = useState(false);
  const [activeCategories, setActiveCategories] = useState<
    Record<string, boolean>
  >(() => activeMapFromPredicate(() => true));

  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const labelLayerRef = useRef<HTMLDivElement | null>(null);
  const labelElementRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const graphRef = useRef<Graph | null>(null);
  const layoutNodesRef = useRef<ILayoutNode[]>([]);
  const clusterAssignmentRef = useRef<IClusterAssignment | null>(null);
  const categoryIndicesRef = useRef<Record<string, number[]>>({});
  const baseColorsRef = useRef<Float32Array | null>(null);
  const baseZoomLevelRef = useRef<number | null>(null);
  const pointSizeScaleRef = useRef(1);
  const pointSizesRef = useRef<Float32Array | null>(null);
  const hasPlayedIntroRef = useRef(false);
  const finalPositionsRef = useRef<Float32Array | null>(null);
  const hubIdByMemberIdRef = useRef<Record<string, string>>({});
  const linkPairsRef = useRef<Float32Array | null>(null);
  const linkColorsAtRestRef = useRef<Float32Array | null>(null);

  const { isIntroPlaying, playIntro, finishIntro, stopIntro } =
    useIntroAnimation({
      graphRef,
      containerRef: canvasContainerRef,
    });

  const latestRef = useRef({
    setSelectedNodeId,
    selectedNodeId,
    setHoveredNodeId,
    focusNodeId: hoveredNodeId || selectedNodeId,
  });
  latestRef.current.setSelectedNodeId = setSelectedNodeId;
  latestRef.current.selectedNodeId = selectedNodeId;
  latestRef.current.focusNodeId = hoveredNodeId || selectedNodeId;
  latestRef.current.setHoveredNodeId = setHoveredNodeId;

  useEffect(() => {
    getCacheEncryptKey(ENCRYPT_KEY_CACHE_ID);
  }, []);

  useEffect(() => {
    if (isGetCacheEncryptKeyLoading) {
      return;
    }
    setEncryptKeyInputValue(hasEncryptKey ? "•" : "");
    getRelationshipGraph(
      hasEncryptKey ? { encryptKey: cachedEncryptKey } : undefined,
    );
  }, [isGetCacheEncryptKeyLoading, hasEncryptKey, cachedEncryptKey]);

  const onChangeEncryptKey = (value: string) => {
    setEncryptKeyInputValue(value);
    setCacheEncryptKey(ENCRYPT_KEY_CACHE_ID, value);
    getRelationshipGraph(value ? { encryptKey: value } : undefined);
  };

  const nodes = relationshipGraph?.nodes || [];
  const edges = relationshipGraph?.edges || [];

  const memberIdSet = useMemo(
    () => new Set(Object.keys(buildHubIdByMemberId(nodes, edges))),
    [nodes, edges],
  );

  const nodesById = useMemo(() => {
    const lookup: Record<string, IGraphNode> = {};
    nodes.forEach((node) => {
      lookup[node.id] = node;
    });
    return lookup;
  }, [nodes]);

  const nodeDisplayColorForNode = (node: IGraphNode) =>
    nodeDisplayColor(node, clusterAssignmentRef.current, isLightMode);

  const onToggleCategory = (type: string) => {
    setActiveCategories((previous) => ({
      ...previous,
      [type]: !previous[type],
    }));
  };

  const placeLabelsWhenReady = () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(syncLabels);
    });
  };

  const replayIntro = (categoryTypes?: string[]) => {
    const graph = graphRef.current;
    const finalPositions = finalPositionsRef.current;
    if (!graph || !finalPositions || prefersReducedMotion()) {
      return;
    }
    let animatedIndices: Set<number> | undefined;
    if (categoryTypes) {
      animatedIndices = new Set(
        categoryTypes.flatMap(
          (categoryType) => categoryIndicesRef.current[categoryType] || [],
        ),
      );
      if (animatedIndices.size === 0) {
        return;
      }
    }
    const introModel = buildIntroModel(
      layoutNodesRef.current,
      finalPositions,
      hubIdByMemberIdRef.current,
      animatedIndices,
    );
    const startPositions = new Float32Array(finalPositions.length);
    writeIntroFrame(introModel, 0, startPositions);
    graph.setPointPositions(startPositions, true);
    graph.render(undefined, 0);
    playIntro(introModel, placeLabelsWhenReady);
  };

  const { onSearchEnter } = useGraphSearch({
    graphRef,
    layoutNodesRef,
    baseZoomLevelRef,
    searchText,
    activeCategories,
    isLightMode,
    finishIntro,
    onSelectNode: setSelectedNodeId,
  });

  const onIsolateCategory = (type: string) => {
    setActiveCategories(
      activeMapFromPredicate((category) => category.type === type),
    );
    replayIntro(type === "WALLET_GROUP" ? [type, "WALLET"] : [type]);
  };

  const onShowAllCategories = () => {
    setActiveCategories(activeMapFromPredicate(() => true));
    replayIntro();
  };

  const runCameraAction = (action: (graph: Graph) => void) => {
    const graph = graphRef.current;
    if (!graph) {
      return;
    }
    action(graph);
  };

  const onZoomToCategory = (type: string) => {
    const indices = categoryIndicesRef.current[type];
    if (!indices || indices.length === 0) {
      return;
    }
    runCameraAction((graph) => graph.fitViewByPointIndices(indices, 700, 0.2));
  };

  const onZoomIn = () =>
    runCameraAction((graph) =>
      graph.setZoomLevel(graph.getZoomLevel() * 1.4, 250),
    );

  const onZoomOut = () =>
    runCameraAction((graph) =>
      graph.setZoomLevel(graph.getZoomLevel() / 1.4, 250),
    );

  const onFitView = () => runCameraAction((graph) => graph.fitView(500, 0.08));

  const buildFocusedLinkColors = (focusNodeId: string | null): Float32Array => {
    const linkColorsAtRest = linkColorsAtRestRef.current;
    const linkPairs = linkPairsRef.current;
    if (!linkColorsAtRest || !linkPairs) {
      return new Float32Array(0);
    }
    const focusPointIndex = layoutNodesRef.current.findIndex(
      (node) => node.id === focusNodeId,
    );
    if (focusPointIndex === -1) {
      return linkColorsAtRest;
    }

    const focusedLinkColors = new Float32Array(linkColorsAtRest);
    for (let linkIndex = 0; linkIndex < linkPairs.length / 2; linkIndex += 1) {
      if (
        linkPairs[linkIndex * 2] === focusPointIndex ||
        linkPairs[linkIndex * 2 + 1] === focusPointIndex
      ) {
        focusedLinkColors[linkIndex * 4 + 3] = FOCUSED_LINK_ALPHA;
      }
    }

    return focusedLinkColors;
  };

  const syncPointSizeScale = () => {
    const graph = graphRef.current;
    const baseZoomLevel = baseZoomLevelRef.current;
    if (!graph || !baseZoomLevel) {
      return;
    }

    const zoomRatio = Math.max(1, graph.getZoomLevel() / baseZoomLevel);
    const pointSizeScale = Math.min(MAX_ZOOM_POINT_SCALE, Math.sqrt(zoomRatio));
    if (Math.abs(pointSizeScale - pointSizeScaleRef.current) < 0.01) {
      return;
    }

    pointSizeScaleRef.current = pointSizeScale;
    graph.setConfigPartial({ pointSizeScale });
  };

  const syncMemberLabelVisibility = () => {
    const graph = graphRef.current;
    const baseZoomLevel = baseZoomLevelRef.current;
    if (!graph || !baseZoomLevel) {
      return;
    }
    setIsZoomedInEnough(
      graph.getZoomLevel() / baseZoomLevel >= MEMBER_LABEL_ZOOM_RATIO,
    );
  };

  const onGraphZoom = () => {
    syncPointSizeScale();
    syncMemberLabelVisibility();
    syncLabels();
  };

  const syncLabels = () => {
    const graph = graphRef.current;
    if (!graph) {
      return;
    }
    syncLabelPositions(
      graph,
      layoutNodesRef.current,
      labelElementRefs.current,
      latestRef.current.selectedNodeId,
      pointSizesRef.current,
      pointSizeScaleRef.current,
    );
  };

  useEffect(() => {
    if (!canvasContainerRef.current) {
      return () => {};
    }

    const graph = new Graph(canvasContainerRef.current, {
      backgroundColor: "transparent",
      enableSimulation: false,
      rescalePositions: false,
      enableDrag: true,
      enableZoom: true,
      renderHoveredPointRing: true,
      scalePointsOnZoom: false,
      fitViewOnInit: false,
      fitViewPadding: 0.08,
      transitionDuration: 0,
      curvedLinks: true,
      linkColorInterpolateFromEndpoints: true,
      linkDefaultColor: isLightMode ? "#999999" : "#383838",
      linkOpacity: 1,
      linkGreyoutOpacity: isLightMode ? 0.7 : 0.3,
      pointGreyoutOpacity: 0.08,
      onPointClick: (index) => {
        const node = layoutNodesRef.current[index];
        if (node) {
          latestRef.current.setSelectedNodeId(node.id);
        }
      },
      onBackgroundClick: () => {
        latestRef.current.setSelectedNodeId(null);
      },
      onPointMouseOver: (index) => {
        const node = layoutNodesRef.current[index];
        if (node) {
          latestRef.current.setHoveredNodeId(node.id);
        }
      },
      onPointMouseOut: () => {
        latestRef.current.setHoveredNodeId(null);
      },
      onZoom: onGraphZoom,
      onDrag: syncLabels,
      onDragEnd: syncLabels,
    });
    graphRef.current = graph;

    const onWindowResize = () => syncLabels();
    window.addEventListener("resize", onWindowResize);

    return () => {
      window.removeEventListener("resize", onWindowResize);
      graph.destroy();
      graphRef.current = null;
    };
  }, []);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) {
      return;
    }
    setIsGraphSettled(false);
    if (nodes.length === 0) {
      graph.setPointPositions(new Float32Array(0));
      graph.setPointColors(new Float32Array(0));
      graph.setPointSizes(new Float32Array(0));
      graph.setLinks(new Float32Array(0));
      graph.setLinkColors(new Float32Array(0));
      graph.render(undefined, 0);
      layoutNodesRef.current = [];
      clusterAssignmentRef.current = null;
      categoryIndicesRef.current = {};
      baseColorsRef.current = null;
      linkPairsRef.current = null;
      finalPositionsRef.current = null;
      linkColorsAtRestRef.current = null;
      return;
    }

    let isCancelled = false;
    const loadGraphData = () => {
      if (isCancelled || graphRef.current !== graph) {
        return;
      }

      const container = canvasContainerRef.current;
      const aspectRatio =
        container && container.clientHeight > 0
          ? container.clientWidth / container.clientHeight
          : DEFAULT_ASPECT_STRETCH_X;

      const initialClusterAssignment = buildClusterAssignment(
        nodes,
        edges,
        aspectRatio,
      );
      const {
        layoutNodes,
        clusterAssignment,
        memberIdSet: layoutMemberIdSet,
      } = computeGraphLayout(
        nodes,
        edges,
        initialClusterAssignment,
        aspectRatio,
      );
      layoutNodesRef.current = layoutNodes;
      clusterAssignmentRef.current = clusterAssignment;

      const buffers = buildGraphBuffers(
        layoutNodes,
        edges,
        clusterAssignment,
        layoutMemberIdSet,
        isLightMode,
      );
      categoryIndicesRef.current = buffers.categoryIndices;
      baseColorsRef.current = buffers.colors;
      pointSizesRef.current = buffers.sizes;

      linkPairsRef.current = buffers.linkPairs;
      linkColorsAtRestRef.current = buffers.linkColorsAtRest;

      graph.setPointPositions(buffers.positions, true);
      graph.setPointColors(buffers.colors);
      graph.setPointSizes(buffers.sizes);
      graph.setLinks(buffers.linkPairs);
      graph.setLinkColors(
        buildFocusedLinkColors(latestRef.current.focusNodeId),
      );
      graph.trackPointPositionsByIndices(layoutNodes.map((_, index) => index));
      finalPositionsRef.current = buffers.positions;
      hubIdByMemberIdRef.current = buildHubIdByMemberId(nodes, edges);

      const shouldPlayIntro =
        !hasPlayedIntroRef.current && !prefersReducedMotion();
      hasPlayedIntroRef.current = true;
      let introModel: IIntroModel | null = null;
      if (shouldPlayIntro) {
        introModel = buildIntroModel(
          layoutNodes,
          buffers.positions,
          hubIdByMemberIdRef.current,
        );
        const startPositions = new Float32Array(buffers.positions.length);
        writeIntroFrame(introModel, 0, startPositions);
        graph.setPointPositions(startPositions, true);
        graph.render(undefined, 0);
        graph.fitViewByPointPositions(Array.from(buffers.positions), 0, 0.08);
      } else {
        graph.render(undefined, 0);
        graph.fitView(0, 0.08);
      }

      // let the fitted camera land, then reveal the graph (and start the intro)
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (isCancelled) {
            return;
          }
          baseZoomLevelRef.current = graph.getZoomLevel();
          setIsZoomedInEnough(false);
          pointSizeScaleRef.current = 1;
          graph.setConfigPartial({ pointSizeScale: 1 });
          setIsGraphSettled(true);
          if (introModel) {
            playIntro(introModel, placeLabelsWhenReady);
          } else {
            syncLabels();
          }
        });
      });
    };
    graph.ready.then(loadGraphData);

    return () => {
      isCancelled = true;
      stopIntro();
    };
  }, [nodes, edges, isLightMode]);

  useAgentTaskPulse({ graphRef, baseColorsRef, layoutNodesRef });

  useEffect(() => {
    syncLabels();
  }, [
    hoveredNodeId,
    selectedNodeId,
    searchText,
    activeCategories,
    isZoomedInEnough,
  ]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph || !linkColorsAtRestRef.current) {
      return;
    }
    graph.setLinkColors(
      buildFocusedLinkColors(hoveredNodeId || selectedNodeId),
    );
    graph.render(undefined, 0);
  }, [hoveredNodeId, selectedNodeId]);

  useGraphHighlight({
    graphRef,
    layoutNodesRef,
    activeCategories,
    searchText,
    selectedNodeId,
    hoveredNodeId,
    nodes,
    edges,
  });

  const selectedNode = selectedNodeId ? nodesById[selectedNodeId] : null;

  const normalizedSearch = searchText.trim().toLowerCase();
  const focusIds = selectedNodeId
    ? new Set([selectedNodeId, ...neighborIdsOf(selectedNodeId, edges)])
    : null;
  const labelNodes = nodes.filter((node) => {
    const categoryOn = activeCategories[node.type];
    const matchesSearch =
      !normalizedSearch || nodeMatchesSearch(node, normalizedSearch);
    const inFocus = !focusIds || focusIds.has(node.id);
    const isMemberLabelWanted =
      !memberIdSet.has(node.id) ||
      node.id === hoveredNodeId ||
      node.id === selectedNodeId ||
      isZoomedInEnough ||
      Boolean(normalizedSearch);
    return categoryOn && matchesSearch && inFocus && isMemberLabelWanted;
  });

  return (
    <Wrapper>
      <div className="header">
        <div>
          <div className="header-title">
            {translate("relationshipGraph.title")}
          </div>
        </div>
        <div className="header-search">
          <Form>
            <PasswordInput
              name="relationshipGraphEncryptKey"
              placeholder={translate("wallet.encryptKey")}
              width="16rem"
              extendClass="relationship-graph"
              onChange={onChangeEncryptKey}
              initialValue={encryptKeyInputValue}
              shouldHideValue
            />
          </Form>

          <div
            style={{ display: "contents" }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                onSearchEnter();
              }
            }}
          >
            <SearchInput
              value={searchText}
              onChange={setSearchText}
              placeholder={translate("button.search")}
              style={{ width: "25rem" }}
            />
          </div>
        </div>
      </div>

      <div className="legend">
        {CATEGORY_LIST.map((category) => {
          const count = nodes.filter(
            (node) => node.type === category.type,
          ).length;
          const active = activeCategories[category.type];
          return (
            <div
              key={category.type}
              className={`legend-chip ${active ? "active" : "off"}`}
              onClick={() => onToggleCategory(category.type)}
              onDoubleClick={() => onZoomToCategory(category.type)}
              title={translate("relationshipGraph.legend.chipTooltip")}
            >
              <span
                className="swatch"
                style={{
                  background: legendSwatchBackground(
                    category.type,
                    isLightMode,
                  ),
                }}
              />
              {translate(category.labelKey)}
              <span className="count">{count}</span>
              <span
                className="only-link"
                onClick={(event) => {
                  event.stopPropagation();
                  onIsolateCategory(category.type);
                }}
              >
                {translate("relationshipGraph.legend.only")}
              </span>
            </div>
          );
        })}
        {Object.values(activeCategories).some((isActive) => !isActive) ? (
          <div className="legend-show-all" onClick={onShowAllCategories}>
            {translate("relationshipGraph.legend.showAll")}
          </div>
        ) : null}
      </div>

      <div className="graph-area">
        <div className="graph-canvas" style={{ position: "relative" }}>
          <div
            ref={canvasContainerRef}
            style={{ position: "absolute", inset: 0 }}
          />
          <div
            ref={labelLayerRef}
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              overflow: "hidden",
              opacity: isIntroPlaying ? 0 : 1,
              transition: "opacity 400ms ease",
            }}
          >
            {labelNodes.map((node) => (
              <div
                key={node.id}
                ref={(element) => {
                  labelElementRefs.current[node.id] = element;
                }}
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  display: "none",
                  fontSize: "1.1rem",
                  whiteSpace: "nowrap",
                  color: isLightMode ? "#555555" : "#c8c8c8",
                  textShadow: isLightMode ? LABEL_HALO_LIGHT : LABEL_HALO_DARK,
                  pointerEvents: "auto",
                  cursor: "pointer",
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  setSelectedNodeId(node.id);
                }}
              >
                {displayLabel(node)}
              </div>
            ))}
          </div>

          {loading && nodes.length === 0 ? (
            <Spin style={{ margin: "6rem auto", display: "flex" }} />
          ) : nodes.length === 0 ? (
            <Empty style={{ margin: "6rem auto" }} />
          ) : null}

          <div
            className={`graph-loading-overlay${
              nodes.length > 0 && !isGraphSettled ? "" : " hidden"
            }`}
          >
            <Spin size="middle" />
          </div>

          <div className="stat-strip">
            <div className="stat">
              <b>{nodes.length}</b>
              <span>{translate("relationshipGraph.stat.entities")}</span>
            </div>
            <div className="stat">
              <b>{edges.length}</b>
              <span>{translate("relationshipGraph.stat.links")}</span>
            </div>
          </div>

          <div className="zoom-controls">
            <div
              className="zoom-button"
              onClick={onZoomIn}
              title={translate("relationshipGraph.zoom.in")}
            >
              +
            </div>
            <div
              className="zoom-button"
              onClick={onZoomOut}
              title={translate("relationshipGraph.zoom.out")}
            >
              &minus;
            </div>
            <div
              className="zoom-button"
              onClick={onFitView}
              title={translate("relationshipGraph.zoom.fit")}
            >
              &#x2922;
            </div>
          </div>

          <div className={`hint ${selectedNode ? "panel-open" : ""}`}>
            {translate("relationshipGraph.hint")}
          </div>
        </div>

        {selectedNode ? (
          <DetailPanel
            selectedNode={selectedNode}
            nodesById={nodesById}
            edges={edges}
            isLightMode={isLightMode}
            nodeDisplayColor={nodeDisplayColorForNode}
            onClose={() => setSelectedNodeId(null)}
          />
        ) : null}
      </div>
    </Wrapper>
  );
};

export default connect((state: RootState) => ({
  isLightMode: state?.Layout?.isLightMode,
}))(RelationshipGraph);
