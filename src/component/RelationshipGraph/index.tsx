import { useEffect, useMemo, useRef, useState } from "react";
import { Empty, Spin } from "antd";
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
  buildLayout,
  neighborIdsOf,
} from "./utils/layout";
import { displayLabel } from "./utils/graphNode";
import { syncLabelPositions } from "./utils/labelPlacement";
import { buildGraphBuffers } from "./utils/graphBuffers";
import {
  restoreDefaultSimulationDecay,
  runWarmupSimulation,
} from "./utils/simulationWarmup";
import {
  calibratePointSizesForZoom,
  startSettleLoop,
} from "./utils/settleLoop";
import { useAgentTaskPulse } from "./hooks/useAgentTaskPulse";
import { useGraphHighlight } from "./hooks/useGraphHighlight";

type IProps = { isLightMode: boolean };

// Reuses campaignId 0, the same fallback campaign-scoped screens use when
// none is selected, so a key typed there is already picked up here for free.
const ENCRYPT_KEY_CACHE_ID = 0;

const USER_CAMERA_RECENCY_MS = 1500;
// Last-resort safety net only — the normal path reveals via
// onSimulationEnd once the (accelerated) simulation converges. This exists
// only in case that never fires, so the overlay never blocks indefinitely.
const MAX_INITIAL_SETTLE_WAIT_MS = 5000;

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
  const pointSizesRef = useRef<Float32Array | null>(null);
  const settleIntervalIdRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const settleRevealTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const lastUserCameraInteractionAtRef = useRef(0);
  const isUserRecentlyInControlOfCamera = () =>
    Date.now() - lastUserCameraInteractionAtRef.current <
    USER_CAMERA_RECENCY_MS;
  const userHasTakenCameraControlRef = useRef(false);

  const latestRef = useRef({
    setSelectedNodeId,
    selectedNodeId,
    setHoveredNodeId,
  });
  latestRef.current.setSelectedNodeId = setSelectedNodeId;
  latestRef.current.selectedNodeId = selectedNodeId;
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

  const onIsolateCategory = (type: string) =>
    setActiveCategories(
      activeMapFromPredicate((category) => category.type === type),
    );

  const onShowAllCategories = () =>
    setActiveCategories(activeMapFromPredicate(() => true));

  const markUserTookCameraControl = () => {
    lastUserCameraInteractionAtRef.current = Date.now();
    userHasTakenCameraControlRef.current = true;
    if (settleIntervalIdRef.current) {
      clearInterval(settleIntervalIdRef.current);
      settleIntervalIdRef.current = null;
    }
  };

  const runCameraAction = (action: (graph: Graph) => void) => {
    const graph = graphRef.current;
    if (!graph) {
      return;
    }
    markUserTookCameraControl();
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
    );
  };

  // Construct the Graph once; data/colors/clusters are pushed in imperatively
  // by the effects below — the instance is never torn down except on unmount.
  useEffect(() => {
    if (!canvasContainerRef.current) {
      return () => {};
    }

    const graph = new Graph(canvasContainerRef.current, {
      backgroundColor: "transparent",
      pointDefaultSize: 14,
      enableDrag: true,
      enableZoom: true,
      renderHoveredPointRing: true,
      scalePointsOnZoom: true,
      fitViewOnInit: false,
      fitViewPadding: 0.08,
      curvedLinks: true,
      linkColorInterpolateFromEndpoints: true,
      linkDefaultColor: isLightMode ? "#999999" : "#383838",
      linkOpacity: 0.85,
      linkGreyoutOpacity: isLightMode ? 0.7 : 0.3,
      pointGreyoutOpacity: 0.08,
      simulationFriction: 0.9,
      simulationGravity: 0.05,
      simulationRepulsion: 1.4,
      simulationCollision: 0.8,
      simulationCollisionPadding: 7,
      simulationCluster: 0.8,
      simulationLinkSpring: 0.5,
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
      onSimulationTick: syncLabels,
      onZoom: (_event, userDriven) => {
        if (userDriven) {
          lastUserCameraInteractionAtRef.current = Date.now();
          userHasTakenCameraControlRef.current = true;
          if (settleIntervalIdRef.current) {
            clearInterval(settleIntervalIdRef.current);
            settleIntervalIdRef.current = null;
          }
        }
        syncLabels();
      },
      onDrag: () => {
        lastUserCameraInteractionAtRef.current = Date.now();
        userHasTakenCameraControlRef.current = true;
        if (settleIntervalIdRef.current) {
          clearInterval(settleIntervalIdRef.current);
          settleIntervalIdRef.current = null;
        }
        syncLabels();
      },
      onSimulationEnd: () => {
        if (settleRevealTimeoutRef.current) {
          clearTimeout(settleRevealTimeoutRef.current);
          settleRevealTimeoutRef.current = null;
        }
        restoreDefaultSimulationDecay(graphRef.current);
        if (!userHasTakenCameraControlRef.current) {
          graphRef.current?.fitView(0, 0.08);
        }
        if (settleIntervalIdRef.current) {
          clearInterval(settleIntervalIdRef.current);
          settleIntervalIdRef.current = null;
        }
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (
              !userHasTakenCameraControlRef.current &&
              pointSizesRef.current
            ) {
              calibratePointSizesForZoom(
                graphRef.current,
                pointSizesRef.current,
              );
            }
            setIsGraphSettled(true);
          });
        });
      },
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
    if (settleRevealTimeoutRef.current) {
      clearTimeout(settleRevealTimeoutRef.current);
      settleRevealTimeoutRef.current = null;
    }
    if (nodes.length === 0) {
      graph.setPointPositions(new Float32Array(0));
      graph.setPointColors(new Float32Array(0));
      graph.setPointSizes(new Float32Array(0));
      graph.setPointClusters([]);
      graph.setClusterPositions([]);
      graph.setLinks(new Float32Array(0));
      graph.setLinkColors(new Float32Array(0));
      graph.render();
      layoutNodesRef.current = [];
      clusterAssignmentRef.current = null;
      categoryIndicesRef.current = {};
      baseColorsRef.current = null;
      return;
    }

    const MIN_ASPECT_STRETCH_X = 2.2;
    const containerAspectRatio = Math.max(
      MIN_ASPECT_STRETCH_X,
      canvasContainerRef.current && canvasContainerRef.current.clientHeight > 0
        ? canvasContainerRef.current.clientWidth /
            canvasContainerRef.current.clientHeight
        : DEFAULT_ASPECT_STRETCH_X,
    );

    const clusterAssignment = buildClusterAssignment(
      nodes,
      edges,
      containerAspectRatio,
    );
    const layoutNodes = buildLayout(nodes, edges, clusterAssignment);
    layoutNodesRef.current = layoutNodes;
    clusterAssignmentRef.current = clusterAssignment;

    const buffers = buildGraphBuffers(
      layoutNodes,
      edges,
      clusterAssignment,
      isLightMode,
    );
    categoryIndicesRef.current = buffers.categoryIndices;
    baseColorsRef.current = buffers.colors;
    pointSizesRef.current = buffers.sizes;

    graph.setPointPositions(buffers.positions);
    graph.setPointColors(buffers.colors);
    graph.setPointSizes(buffers.sizes);
    graph.setPointClusters(buffers.clusters);
    graph.setClusterPositions(buffers.clusterPositions);
    graph.setLinks(buffers.linkPairs);
    graph.setLinkColors(buffers.linkColors);
    graph.render();
    graph.trackPointPositionsByIndices(layoutNodes.map((_, index) => index));
    syncLabels();

    lastUserCameraInteractionAtRef.current = 0;
    userHasTakenCameraControlRef.current = false;

    // Positions the camera once the (device-ready-gated) warmup above has
    // actually run, but does not itself reveal — that's left to
    // onSimulationEnd (fires once the library's own convergence check
    // confirms it) or the fallback timeout below, so the overlay never
    // lifts on our own guess that the warmup budget was enough. Reads
    // graphRef.current rather than the closed-over `graph` since a newer
    // data push or unmount could happen before this resolves.
    runWarmupSimulation(graph).then(() => {
      graphRef.current?.fitView(0, 0.1);
    });

    settleRevealTimeoutRef.current = setTimeout(() => {
      settleRevealTimeoutRef.current = null;
      restoreDefaultSimulationDecay(graphRef.current);
      if (!userHasTakenCameraControlRef.current) {
        graphRef.current?.fitView(0, 0.1);
      }
      setIsGraphSettled(true);
    }, MAX_INITIAL_SETTLE_WAIT_MS);

    settleIntervalIdRef.current = startSettleLoop({
      graphRef,
      layoutNodes,
      clusterAssignment,
      sizes: buffers.sizes,
      isUserRecentlyInControlOfCamera,
    });

    return () => {
      if (settleIntervalIdRef.current) {
        clearInterval(settleIntervalIdRef.current);
        settleIntervalIdRef.current = null;
      }
      if (settleRevealTimeoutRef.current) {
        clearTimeout(settleRevealTimeoutRef.current);
        settleRevealTimeoutRef.current = null;
      }
    };
  }, [nodes, edges, isLightMode]);

  useAgentTaskPulse({ graphRef, baseColorsRef, layoutNodesRef });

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
      !normalizedSearch ||
      displayLabel(node).toLowerCase().includes(normalizedSearch);
    const inFocus = !focusIds || focusIds.has(node.id);
    return categoryOn && matchesSearch && inFocus;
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
          <PasswordInput
            name="relationshipGraphEncryptKey"
            placeholder={translate("wallet.encryptKey")}
            width="16rem"
            extendClass="relationship-graph"
            onChange={onChangeEncryptKey}
            initialValue={encryptKeyInputValue}
            shouldHideValue
          />

          <SearchInput
            value={searchText}
            onChange={setSearchText}
            placeholder={translate("button.search")}
            style={{ width: "25rem" }}
          />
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
                  left: 10,
                  top: -6,
                  display: "none",
                  fontSize: "1.1rem",
                  whiteSpace: "nowrap",
                  color: isLightMode ? "#555555" : "#c8c8c8",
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
