import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  Node,
  Edge,
  BackgroundVariant,
  MarkerType,
  ConnectionMode,
  Connection,
  ReactFlowInstance,
  NodeChange,
  EdgeChange,
  NodePositionChange,
} from "@xyflow/react";
import { connect } from "react-redux";
import { useMenuState } from "@szhsin/react-menu";
import _ from "lodash";
import { message, Tooltip } from "antd";
import { ModalCampaign } from "@/component";
import PanelSplitter from "@/component/PanelSplitter";
import { RootState } from "@/redux/store";
import { INodeData, IWorkflowData } from "@/types/interface";
import { IPreference, IWorkflow } from "@/electron/type";
import {
  IUndoRedo,
  actInitFlowData,
  actSetNodes,
  actSetEdges,
  actSaveSelectedNode,
  actSaveSelectedEdge,
  actSetSelectedWorkflowType,
  actSetWorkflowAgentPanelOpen,
} from "@/redux/workflowRunner";
import { actSetSidebarOpen } from "@/redux/layout";
import {
  EXTENSION,
  EXTENSION_NAME_SEARCH,
  NODE_STATUS,
  NODE_TYPE,
} from "@/electron/constant";
import { EDGE_TYPE, EDGE_HANDLE } from "@/config/constant";
import { EdgeConditionType } from "@/electron/simulator/workflow/common";
import { useTranslation, useGetListExtensionByName } from "@/hook";
import { IStatus } from "@/redux/campaignProfile";
import ContextMenu from "./ContextMenu";
import Panel from "./Panel";
import WorkflowAgentPanel from "./WorkflowAgentPanel";
import {
  DEFAULT_PANEL_WIDTH,
  MAX_PANEL_WIDTH,
  MIN_CANVAS_WIDTH,
  MIN_PANEL_WIDTH,
  clampPanelWidth,
  readSavedPanelWidth,
  savePanelWidth,
} from "./WorkflowAgentPanel/panelWidth";
import { useAgentPanelMotion } from "./WorkflowAgentPanel/useAgentPanelMotion";
import { useCanvasView } from "./WorkflowAgentPanel/useCanvasView";
import AlignmentGuides from "./AlignmentGuides";
import AgentBubble from "./AgentBubble";
import { PageWrapper, StatusWrapper, CornerPanel } from "./style";
import CustomNode from "./Node/CustomNode";
import StartNode from "./Node/StartNode";
import CommentNode from "./Node/CommentNode";
import EndNode from "./Node/EndNode";
import SuccessEdge from "./Edge/SuccessEdge";
import ErrorEdge from "./Edge/ErrorEdge";
import CustomConnectionLine from "./CustomConnectionLine";
import {
  edgeColorDarkMode,
  edgeColorLightMode,
  ConnectError,
  getConnectError,
  LayoutDirection,
  AlignmentLines,
  getDragPosition,
  getLayoutedElements,
  getNewNodeId,
  ensureStartEndNodes,
  cleanUpWrongEdge,
  setContinueOnError,
} from "./util";
import Monitor from "./Monitor";
import BeforeQuitHandler from "./BeforeQuitHandler";
import ModalNodeConfig from "./ModalNodeConfig";
import ModalWorkflowSetting from "./Modal/ModalWorkflowSetting";
import ModalTokenPrice from "./Modal//ModalTokenPrice";
import ModalWorkflowOutput from "./Modal/ModalWorkflowOutput";
import ModalMarketcap from "./Modal/ModalMarketcap";
import ModalQueueData from "./Modal/ModalQueueData";
import ModalInstruction from "./Modal/ModalInstruction";
import ModalContractSniperResult from "./Modal/ModalContractSniperResult";
import ModalAnalyzeVariable from "./Modal/ModalAnalyzeVariable";
import {
  ProposalKind,
  type ProposalPayload,
} from "@/electron/workflowAgent/proposal";
import {
  layoutCreatedWorkflow,
  recenterAddedNodes,
} from "@/component/WorkflowAgent/applyProposal";

const NEW_PROCESSOR_SIZE = { width: 150, height: 66 };
const NEW_COMMENT_SIZE = { width: 300, height: 132 };

let draggingNodeId: string | null = null;

const nodeTypes: any = {
  [NODE_TYPE.CUSTOM_NODE]: CustomNode,
  [NODE_TYPE.START_NODE]: StartNode,
  [NODE_TYPE.END_NODE]: EndNode,
  [NODE_TYPE.COMMENT_NODE]: CommentNode,
};

const edgeTypes = {
  [EDGE_TYPE.SUCCESS]: SuccessEdge,
  [EDGE_TYPE.ERROR]: ErrorEdge,
};

type IProps = {
  flowData: IUndoRedo | null;
  selectedNodeID: string | null;
  isAgentPanelOpen: boolean;
  actSetSidebarOpen: (payload: boolean) => void;
  selectedWorkflow: IWorkflow | null;
  preference: IPreference | null;
  actInitFlowData: (payload: { nodes: Node[]; edges: Edge[] }) => void;
  actSetNodes: (payload: { nodes: Node[]; saveHistory: boolean }) => void;
  actSetEdges: (payload: { edges: Edge[]; saveHistory: boolean }) => void;
  isLightMode: boolean;
  actSaveSelectedNode: (payload: string | null) => void;
  actSaveSelectedEdge: (payload: string | null) => void;
  actSetSelectedWorkflowType: (payload: string | null) => void;
  actSetWorkflowAgentPanelOpen: (payload: boolean) => void;
  status: IStatus;
  currentRound: number;
};

const Workflow = (props: IProps) => {
  const {
    flowData,
    selectedNodeID,
    isAgentPanelOpen,
    selectedWorkflow,
    preference,
    isLightMode,
    status,
    currentRound,
    actSetSidebarOpen,
    actInitFlowData,
    actSetNodes,
    actSetEdges,
    actSaveSelectedNode,
    actSaveSelectedEdge,
    actSetSelectedWorkflowType,
  } = props;
  const { translate } = useTranslation();
  const { nodes = [], edges = [] } = flowData?.present || {};
  const [agentPanelWidth, setAgentPanelWidth] =
    useState<number>(readSavedPanelWidth);

  const agentPanelEdgeRef = useRef<SVGSVGElement>(null);
  useAgentPanelMotion(agentPanelEdgeRef, isAgentPanelOpen);

  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [anchorPoint, setAnchorPoint] = useState({ x: 0, y: 0 });
  const [menuProps, toggleMenu] = useMenuState();
  const [appliedProposal, setAppliedProposal] =
    useState<ProposalPayload | null>(null);
  const [reactFlowInstance, setReactFlowInstance] =
    useState<ReactFlowInstance | null>(null);
  const { getListExtensionByName } = useGetListExtensionByName();
  const [alignmentLines, setAlignmentLines] = useState<AlignmentLines>({
    vertical: null,
    horizontal: null,
  });

  const clearAlignmentLines = useCallback(() => {
    setAlignmentLines({ vertical: null, horizontal: null });
  }, []);

  const getSnappedPosition = useCallback(
    (nodeId: string, nextPosition: { x: number; y: number }) => {
      return getDragPosition(nodeId, nextPosition, nodes);
    },
    [nodes],
  );

  const { refitCanvas } = useCanvasView({
    canvasRef: reactFlowWrapper,
    reactFlowInstance,
    nodes,
    isPanelOpen: isAgentPanelOpen,
    panelWidth: agentPanelWidth,
  });

  const onLayout = useCallback(
    (direction: LayoutDirection) => {
      const { nodes: layoutedNodes, edges: layoutedEdges } =
        getLayoutedElements(nodes, edges, direction);

      // Clean up orphaned edges after layout
      const cleanedEdges = cleanUpWrongEdge(
        layoutedEdges,
        layoutedNodes as Node[],
      );

      actSetNodes({ nodes: layoutedNodes as Node[], saveHistory: true });
      // saveHistory: false, so one undo reverts both
      actSetEdges({ edges: cleanedEdges, saveHistory: false });

      refitCanvas();
    },
    [nodes, edges, reactFlowInstance],
  );

  useEffect(() => {
    refitCanvas();
  }, [reactFlowInstance]);

  useEffect(() => {
    return () => {
      actSaveSelectedNode(null);
      actSaveSelectedEdge(null);
    };
  }, []);

  const getCanvasCenter = () => {
    const reactFlowBounds = reactFlowWrapper?.current?.getBoundingClientRect();
    return (
      reactFlowInstance?.screenToFlowPosition({
        x: (reactFlowBounds?.width || 0) / 2,
        y: (reactFlowBounds?.height || 0) / 2 - 40,
      }) || { x: 0, y: 0 }
    );
  };

  useEffect(() => {
    const nextNodes = ensureStartEndNodes(nodes, getCanvasCenter);
    if (nextNodes !== nodes) {
      actSetNodes({ nodes: nextNodes, saveHistory: false });
    }
  }, [nodes, reactFlowInstance]);

  useEffect(() => {
    if (!selectedWorkflow) {
      return;
    }

    const workflowData: IWorkflowData = JSON.parse(
      selectedWorkflow.data || JSON.stringify({ nodes: [], edges: [] }),
    );

    // Clean up orphaned edges before initializing flow data
    const cleanedEdges = cleanUpWrongEdge(
      workflowData?.edges || [],
      workflowData?.nodes || [],
    );

    actInitFlowData({
      nodes: workflowData?.nodes || [],
      edges: cleanedEdges,
    });

    refitCanvas();
  }, [selectedWorkflow?.id]);

  // an accepted agent proposal
  useEffect(() => {
    if (!appliedProposal) {
      return;
    }
    const proposedIds = new Set(
      (appliedProposal.compiled.nodes as Node[]).map((node) => node.id),
    );
    const isMeasured = nodes
      .filter((node: Node) => proposedIds.has(node.id))
      .every((node: Node) => Boolean(node.measured?.width));
    if (!isMeasured) {
      return;
    }
    setAppliedProposal(null);
    if (appliedProposal.kind === ProposalKind.REPLACE) {
      const { nodes: layoutedNodes } = layoutCreatedWorkflow(
        appliedProposal,
        nodes,
      );
      actSetNodes({ nodes: layoutedNodes, saveHistory: false });
    } else {
      actSetNodes({
        nodes: recenterAddedNodes(appliedProposal, nodes),
        saveHistory: false,
      });
    }
    refitCanvas();
  }, [nodes, appliedProposal]);

  const onAgentPanelResize = (sizes: number[]) => {
    if (sizes[1]) {
      setAgentPanelWidth(sizes[1]);
    }
  };

  const onAgentPanelResizeEnd = (sizes: number[]) => {
    const nextWidth = clampPanelWidth(sizes[1] || DEFAULT_PANEL_WIDTH);
    setAgentPanelWidth(nextWidth);
    savePanelWidth(nextWidth);
    refitCanvas();
  };

  const onResetAgentPanelWidth = () => {
    setAgentPanelWidth(DEFAULT_PANEL_WIDTH);
    savePanelWidth(DEFAULT_PANEL_WIDTH);
    refitCanvas();
  };

  useEffect(() => {
    actSetSidebarOpen(false);
    actSaveSelectedNode(null);
    actSetSelectedWorkflowType(null);
    actSaveSelectedEdge(null);

    getListExtensionByName([
      EXTENSION_NAME_SEARCH[EXTENSION.METAMASK],
      EXTENSION_NAME_SEARCH[EXTENSION.PHANTOM_WALLET],
      EXTENSION_NAME_SEARCH[EXTENSION.RABBY_WALLET],
      EXTENSION_NAME_SEARCH[EXTENSION.MARTIAN_WALLET],
    ]);

    return () => {
      props?.actSetWorkflowAgentPanelOpen(false);
      actInitFlowData({ nodes: [], edges: [] }); // clear state to prevent conflict
    };
  }, []);

  // a line released near an arrow of another node connects to that node,
  // the arrows of the node where the line starts are ignored
  const isValidConnection = useCallback((connection: Edge | Connection) => {
    const { source, target, targetHandle } = connection;
    const isArrow =
      targetHandle === EDGE_HANDLE.SUCCESS ||
      targetHandle === EDGE_HANDLE.ERROR;
    return !(isArrow && source === target);
  }, []);

  const onConnect = useCallback(
    (connection: Edge | Connection) => {
      // a line always ends on the node, never on its arrows
      const params = { ...connection, targetHandle: null };
      const sourceNode: any = _.find(nodes, { id: params?.source });
      const targetNode: any = _.find(nodes, { id: params?.target });

      if (targetNode?.type === NODE_TYPE.START_NODE) {
        return;
      }
      const isWithQueue = sourceNode?.type !== NODE_TYPE.START_NODE;

      // determine conditionType and edge type from source handle
      const isErrorHandle = params?.sourceHandle === EDGE_HANDLE.ERROR;
      let edgeType = EDGE_TYPE.SUCCESS;
      let conditionType: EdgeConditionType | undefined =
        EdgeConditionType.ON_SUCCESS;

      if (isErrorHandle) {
        edgeType = EDGE_TYPE.ERROR;
        conditionType = EdgeConditionType.ON_ERROR;
      }

      const newEdges = addEdge(
        {
          ...params,
          type: edgeType,
          data: { withQueue: isWithQueue },
          ...(conditionType ? { conditionType } : {}),
        },
        edges,
      );

      const connectError = getConnectError(edges, nodes, params);
      if (connectError === ConnectError.INVALID_LOOP) {
        message.warning(translate("workflow.invalidLoop"), 4);
      } else if (connectError === ConnectError.INVALID_EDGE) {
        message.warning(translate("workflow.invalidConnectEdge"), 4);
      } else {
        const cleanedEdges = cleanUpWrongEdge(newEdges, nodes);
        actSetEdges({ edges: cleanedEdges, saveHistory: true });
        // the runner follows an error edge only when "on error" is Continue.
        // saveHistory: false, so one undo reverts both the edge and the setting
        if (isErrorHandle) {
          actSetNodes({
            nodes: setContinueOnError(nodes, params.source),
            saveHistory: false,
          });
        }
      }
    },
    [edges, nodes, translate],
  );

  // one step in the undo history for everything that was deleted: nodes and their lines
  const onDelete = useCallback(
    (deleted: { nodes: Node[]; edges: Edge[] }) => {
      const deletedNodeIds = new Set(deleted.nodes.map((node) => node.id));
      const deletedEdgeIds = new Set(deleted.edges.map((edge) => edge.id));
      const newNodes = nodes.filter((node) => !deletedNodeIds.has(node.id));
      const newEdges = edges.filter((edge) => !deletedEdgeIds.has(edge.id));

      actSetNodes({ nodes: newNodes, saveHistory: true });
      actSetEdges({
        edges: cleanUpWrongEdge(newEdges, newNodes),
        saveHistory: false,
      });
      if (deletedNodeIds.size > 0) {
        actSaveSelectedNode(null);
      }
      if (deletedEdgeIds.size > 0) {
        actSaveSelectedEdge(null);
      }
    },
    [edges, nodes],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      let saveHistory = true;
      let processedChanges = changes;

      const firstChange = changes?.[0];
      const changeType = firstChange?.type;
      if (changeType === "remove") {
        return; // onDelete() does it, together with the edges
      }
      switch (changeType) {
        case "select":
          // when select a Node
          saveHistory = false;
          break;
        case "dimensions":
          // when drag drop to create new Node, @onDrop() will handle @saveHistory = true
          saveHistory = false;
          break;
        case "position": {
          // only save initial position of Node before drag
          const positionChange = firstChange as NodePositionChange | undefined;
          if (positionChange?.dragging) {
            saveHistory = draggingNodeId === null;
            draggingNodeId = positionChange.id;

            if (positionChange?.position) {
              const { position, guides } = getSnappedPosition(
                positionChange.id,
                positionChange.position,
              );

              processedChanges = changes.map((change) => {
                if (
                  change.type === "position" &&
                  change.id === positionChange.id
                ) {
                  const updatedChange = {
                    ...change,
                    position,
                  } as NodePositionChange;
                  updatedChange.positionAbsolute = position;
                  return updatedChange;
                }
                return change;
              });

              setAlignmentLines(guides);
            }
          } else {
            draggingNodeId = null;
            saveHistory = false;
            clearAlignmentLines();
          }
          break;
        }
        default:
          break;
      }

      const updatedNodes = applyNodeChanges(processedChanges, nodes);
      actSetNodes({
        nodes: updatedNodes,
        saveHistory,
      });
    },
    [clearAlignmentLines, getSnappedPosition, nodes],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      const changeType = changes?.[0]?.type;
      if (changeType === "remove") {
        return; // onDelete() does it, together with the nodes
      }
      const saveHistory = changeType !== "select";

      const newEdges = applyEdgeChanges(changes, edges);
      actSetEdges({ edges: newEdges, saveHistory });
    },
    [edges],
  );

  const onOpenContextMenu = (event: React.MouseEvent) => {
    event?.preventDefault();
    setAnchorPoint({ x: event?.clientX, y: event?.clientY });
    toggleMenu(true);
  };

  const onStartStopNode = useCallback(
    (isStart: boolean) => {
      const newNodes = nodes.map((node: Node) => {
        if (selectedNodeID !== null && node?.id !== selectedNodeID) {
          return node;
        }

        let newNode = node;
        const data = node?.data as INodeData;
        // skips a node without configuration, so it never looks ready
        const isNotConfigured = data?.config?.status === NODE_STATUS.INVALID;
        if (isNotConfigured && selectedNodeID === null) {
          return node;
        }

        const nodeData = {
          ...data,
          config: {
            ...data?.config,
            status: isStart ? NODE_STATUS.RUN : NODE_STATUS.STOP,
          },
        };
        newNode = { ...newNode, data: nodeData };

        return newNode;
      });

      actSetNodes({ nodes: newNodes, saveHistory: true });
    },
    [nodes, selectedNodeID],
  );

  const onAskAgent = () => {
    const isInSelection = nodes.some(
      (node: Node) => node.id === selectedNodeID && node.selected,
    );
    if (selectedNodeID && !isInSelection) {
      actSetNodes({
        nodes: nodes.map((node: Node) => ({
          ...node,
          selected: node.id === selectedNodeID,
        })),
        saveHistory: false,
      });
    }
    props?.actSetWorkflowAgentPanelOpen(true);
  };

  const onDuplicateNode = useCallback(() => {
    if (!selectedNodeID) {
      return;
    }

    const node = _.find(nodes, { id: selectedNodeID });
    const newNode: Node = {
      id: getNewNodeId(),
      type: node?.type,
      data: node?.data || {},
      position: { x: node?.position?.x! + 80, y: node?.position?.y! - 70 },
    };

    actSetNodes({ nodes: nodes.concat(newNode), saveHistory: true });
  }, [nodes, selectedNodeID]);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const data = event.dataTransfer.getData("data");
      if (!data) {
        return; // a file or a text, not a node from the panel
      }
      const nodeData: INodeData = JSON.parse(data);

      if (!nodeData?.config?.workflowType) {
        return;
      }

      const cursorPosition = reactFlowInstance?.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      }) || { x: 0, y: 0 };
      const nodeSize =
        nodeData.type === NODE_TYPE.COMMENT_NODE
          ? NEW_COMMENT_SIZE
          : NEW_PROCESSOR_SIZE;
      // the center of the new node is at the cursor
      const position = {
        x: cursorPosition.x - nodeSize.width / 2,
        y: cursorPosition.y - nodeSize.height / 2,
      };
      const newNode: Node = {
        id: getNewNodeId(),
        position,
        data: {
          config: nodeData?.config,
          version: nodeData?.version,
        },
        type: nodeData.type,
      };

      if (nodeData.type === NODE_TYPE.COMMENT_NODE) {
        newNode.width = NEW_COMMENT_SIZE.width;
        newNode.height = NEW_COMMENT_SIZE.height;
      }

      actSetNodes({ nodes: nodes.concat(newNode), saveHistory: true });
      actSaveSelectedNode(newNode?.id);
      actSetSelectedWorkflowType(
        (newNode?.data as INodeData)?.config?.workflowType || null,
      );
    },
    [
      actSaveSelectedNode,
      actSetNodes,
      actSetSelectedWorkflowType,
      nodes,
      reactFlowInstance,
    ],
  );

  const onDragOver = (event: React.DragEvent) => {
    event.preventDefault();
  };

  const edgeColor = useMemo(() => {
    return isLightMode ? edgeColorLightMode : edgeColorDarkMode;
  }, [isLightMode]);

  const edgesWithColor = useMemo(() => {
    const newEdges = edges?.map((edge: Edge) => {
      const markerEnd: any = {
        type: MarkerType.ArrowClosed,
        strokeWidth: 3,
        ...((edge?.markerEnd as object) || {}),
      };
      if (edge.type === EDGE_TYPE.ERROR) {
        return {
          ...edge,
          markerEnd: { ...markerEnd, color: "#ff4d4f" },
        };
      }
      return {
        ...edge,
        style: { ...edge?.style, color: edgeColor, stroke: edgeColor },
        markerEnd: { ...markerEnd, color: edgeColor },
      };
    });

    return newEdges;
  }, [edgeColor, edges]);

  const progress = useMemo(() => {
    let percentage = 0;
    const { totalProfile = 0, totalUnFinishedProfile = 0 } = status || {};
    if (totalProfile !== 0) {
      const completedProfile = totalProfile - totalUnFinishedProfile;
      percentage = Math.round((completedProfile * 100) / totalProfile);
    }

    return percentage;
  }, [status]);

  const completedProfile = useMemo(() => {
    const { totalProfile = 0, totalUnFinishedProfile = 0 } = status || {};
    return totalProfile - totalUnFinishedProfile;
  }, [status]);

  return (
    <PageWrapper>
      <div
        className="percentage"
        style={{ opacity: progress > 0 || currentRound > 0 ? 1 : 0 }}
      >
        <div className="current" style={{ flexBasis: `${progress}%` }}>
          <Tooltip
            title={
              <StatusWrapper>
                <div className="item">
                  <div className="label">
                    <div
                      className="icon"
                      style={{ backgroundColor: "var(--color-success)" }}
                    />

                    <span>{translate("home.numberProfile")}:</span>
                  </div>
                  <div className="value">
                    {status?.totalProfile || 0} profile
                  </div>
                </div>

                <div className="item">
                  <div className="label">
                    <div
                      className="icon"
                      style={{ backgroundColor: "var(--color-blue)" }}
                    />

                    <span>{translate("workflow.runCompleted")}:</span>
                  </div>
                  <div className="value">{completedProfile} profile</div>
                </div>

                <div className="item">
                  <div className="label">
                    <div
                      className="icon"
                      style={{ backgroundColor: "var(--color-pink)" }}
                    />

                    <span>{translate("workflow.currentRound")}:</span>
                  </div>
                  <div className="value">round {currentRound + 1}</div>
                </div>
              </StatusWrapper>
            }
            placement="left"
          >
            <div
              className="mark"
              style={{
                backgroundColor:
                  progress === 100
                    ? "var(--color-success)"
                    : "var(--color-error)",
              }}
            />
          </Tooltip>
        </div>

        <div className="total" style={{ flexBasis: `${100 - progress}%` }} />
      </div>

      <Panel />

      <PanelSplitter
        hasBorderLine
        className={
          isAgentPanelOpen ? "editor-splitter" : "editor-splitter agent-closed"
        }
        style={
          {
            "--agent-panel-width": `${agentPanelWidth}px`,
          } as React.CSSProperties
        }
        onResize={onAgentPanelResize}
        onResizeEnd={onAgentPanelResizeEnd}
        onDraggerDoubleClick={onResetAgentPanelWidth}
      >
        <PanelSplitter.Panel className="canvas-panel" min={MIN_CANVAS_WIDTH}>
          <div
            className="flow"
            onContextMenu={onOpenContextMenu}
            ref={reactFlowWrapper}
          >
            <ReactFlow
              nodes={nodes}
              edges={edgesWithColor}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onDelete={onDelete}
              onConnect={onConnect}
              isValidConnection={isValidConnection}
              onInit={setReactFlowInstance}
              edgeTypes={edgeTypes}
              nodeTypes={nodeTypes}
              maxZoom={20}
              connectionMode={ConnectionMode.Loose}
              connectionRadius={60}
              defaultEdgeOptions={{
                type: EDGE_TYPE.SUCCESS,
                markerEnd: {
                  type: MarkerType.ArrowClosed,
                  color: edgeColor,
                  strokeWidth: 3,
                },
                style: {
                  color: edgeColor,
                  stroke: edgeColor,
                  strokeWidth: 1,
                },
              }}
              connectionLineStyle={{
                strokeWidth: 2,
                color: "#867ae9",
                stroke: "#867ae9",
              }}
              connectionLineComponent={CustomConnectionLine}
              onDrop={onDrop}
              onDragOver={onDragOver}
              fitViewOptions={{
                maxZoom: 1.1,
                minZoom: 1,
              }}
            >
              <CornerPanel position="bottom-right">
                {!preference?.hideMinimap && (
                  <MiniMap
                    className={
                      isLightMode ? "glass-minimap on-light" : "glass-minimap"
                    }
                    style={{ width: 166, height: 110 }}
                    bgColor="transparent"
                    maskColor="transparent"
                    maskStrokeColor="transparent"
                    nodeColor={
                      isLightMode
                        ? "rgba(55, 48, 163, 0.28)"
                        : "rgba(255, 255, 255, 0.36)"
                    }
                    nodeStrokeColor="transparent"
                    nodeBorderRadius={4}
                  />
                )}

                <div
                  className={
                    isAgentPanelOpen
                      ? "corner-buttons hidden"
                      : "corner-buttons"
                  }
                >
                  <AgentBubble />
                  <div className="log-button-room" aria-hidden="true" />
                </div>
              </CornerPanel>
              <Controls />
              <Background variant={BackgroundVariant.Dots} gap={25} />
            </ReactFlow>

            {reactFlowInstance && (
              <AlignmentGuides
                lines={alignmentLines}
                viewport={reactFlowInstance.getViewport()}
              />
            )}
          </div>
        </PanelSplitter.Panel>

        <PanelSplitter.Panel
          className="agent-panel"
          size={isAgentPanelOpen ? agentPanelWidth : 0}
          min={isAgentPanelOpen ? MIN_PANEL_WIDTH : 0}
          max={MAX_PANEL_WIDTH}
          resizable={isAgentPanelOpen}
        >
          <WorkflowAgentPanel onProposalApplied={setAppliedProposal} />

          {/* the bending edge, only visible while the panel slides */}
          <svg className="edge" ref={agentPanelEdgeRef} aria-hidden="true">
            <path className="edge-fill" />
            <path className="edge-fill canvas-tint" />
          </svg>
        </PanelSplitter.Panel>
      </PanelSplitter>
      <ModalNodeConfig />
      <ModalQueueData />
      <ModalInstruction />
      <ModalWorkflowSetting />
      <ModalContractSniperResult />
      <ModalAnalyzeVariable />
      <ModalTokenPrice />
      <ModalWorkflowOutput />
      <ModalMarketcap />
      <ContextMenu
        menuProps={menuProps}
        anchorPoint={anchorPoint}
        toggleMenu={toggleMenu}
        onStartStopNode={onStartStopNode}
        onDuplicateNode={onDuplicateNode}
        onAskAgent={onAskAgent}
        onLayout={onLayout}
      />
      <ModalCampaign isFromWorkflowView={true} />
      <BeforeQuitHandler />
      <Monitor />
    </PageWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    flowData: state?.WorkflowRunner?.flowData,
    selectedNodeID: state?.WorkflowRunner?.selectedNodeID,
    isAgentPanelOpen: Boolean(state?.WorkflowRunner?.isWorkflowAgentPanelOpen),
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
    preference: state?.Preference?.preference,
    isLightMode: state?.Layout?.isLightMode,
    status: state?.CampaignProfile?.status,
    currentRound: state?.WorkflowRunner?.currentRound,
  }),
  {
    actSetSidebarOpen,
    actInitFlowData,
    actSetNodes,
    actSetEdges,
    actSaveSelectedNode,
    actSaveSelectedEdge,
    actSetSelectedWorkflowType,
    actSetWorkflowAgentPanelOpen,
  },
)(Workflow);
