// Turns a Workflow Agent proposal into editor nodes and edges
import _ from "lodash";
import type { Edge, Node } from "@xyflow/react";
import { NODE_TYPE } from "@/electron/constant";
import type {
  ReplaceProposal,
  EditProposal,
} from "@/electron/workflowAgent/proposal";
import type { CompiledSection } from "@/electron/workflowAgent/graph/compile";
import {
  getLayoutedElements,
  getNodeDimensions,
  LayoutDirection,
} from "@/component/Workflow/util";

const ADDED_NODE_OFFSET_Y = 160;
const ADDED_NODE_OFFSET_X = 260;
const SECTION_COMMENT_GAP_X = 24;
const COMMENT_VISIBLE_INSET = 0.25;
const SAME_COLUMN_TOLERANCE = 40;

type AppliedWorkflow = { nodes: Node[]; edges: Edge[] };

const getSectionEntryNode = (
  memberNodes: Node[],
  edges: Edge[],
): Node | undefined => {
  const memberIds = new Set(memberNodes.map((node) => node.id));
  const entryNode = memberNodes.find(
    (node) =>
      !edges.some(
        (edge) => edge.target === node.id && memberIds.has(edge.source),
      ),
  );
  return entryNode || memberNodes[0];
};

const placeSectionComments = (
  nodes: Node[],
  edges: Edge[],
  sections: CompiledSection[],
): Node[] => {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const commentIds = new Set(sections.map((section) => section.commentNodeId));
  const getCenterX = (node: Node) =>
    (node.position?.x || 0) + getNodeDimensions(node).width / 2;
  const flowCenters = nodes
    .filter((node) => !commentIds.has(node.id))
    .map((node) => getCenterX(node));
  const minCenterX = Math.min(...flowCenters);
  const maxCenterX = Math.max(...flowCenters);
  const commentPositionById = new Map<string, { x: number; y: number }>();

  sections.forEach((section) => {
    const memberNodes = section.nodeIds
      .map((nodeId) => nodeById.get(nodeId))
      .filter((node): node is Node => Boolean(node?.position));
    const commentNode = nodeById.get(section.commentNodeId);
    const entryNode = getSectionEntryNode(memberNodes, edges);
    if (!entryNode || !commentNode) {
      return;
    }

    const comment = getNodeDimensions(commentNode);
    const entry = getNodeDimensions(entryNode);
    const hasColumns = maxCenterX - minCenterX > SAME_COLUMN_TOLERANCE;
    const isRightColumn =
      hasColumns && maxCenterX - getCenterX(entryNode) <= SAME_COLUMN_TOLERANCE;
    let commentX = 0;
    if (isRightColumn) {
      commentX =
        entryNode.position.x +
        entry.width +
        SECTION_COMMENT_GAP_X -
        comment.width * COMMENT_VISIBLE_INSET;
    } else {
      commentX =
        entryNode.position.x -
        SECTION_COMMENT_GAP_X -
        comment.width * (1 - COMMENT_VISIBLE_INSET);
    }

    commentPositionById.set(section.commentNodeId, {
      x: commentX,
      y: entryNode.position.y + entry.height / 2 - comment.height / 2,
    });
  });

  return nodes.map((node) => {
    const commentPosition = commentPositionById.get(node.id);
    if (!commentPosition) {
      return node;
    }
    return { ...node, position: commentPosition };
  });
};

export const layoutCreatedWorkflow = (
  proposal: ReplaceProposal,
  measuredNodes: Node[] = [],
): AppliedWorkflow => {
  const { compiled } = proposal;
  const edges = compiled.edges as Edge[];
  const measuredById = new Map(
    measuredNodes.map((node) => [node.id, node.measured]),
  );
  const proposedNodes = (compiled.nodes as Node[]).map((node) => {
    const measured = measuredById.get(node.id);
    return measured ? { ...node, measured } : node;
  });
  const commentIds = new Set(
    compiled.sections.map((section) => section.commentNodeId),
  );
  const flowNodes = proposedNodes.filter((node) => !commentIds.has(node.id));
  const commentNodes =
    compiled.sections.length > 1
      ? proposedNodes.filter((node) => commentIds.has(node.id))
      : [];
  const { nodes: layoutedNodes } = getLayoutedElements(
    flowNodes,
    edges,
    LayoutDirection.VERTICAL,
  );

  return {
    nodes: placeSectionComments(
      [...(layoutedNodes as Node[]), ...commentNodes],
      edges,
      compiled.sections,
    ),
    edges,
  };
};

// added nodes in edge order
const orderAddedNodes = (
  addedNodes: Node[],
  edges: Edge[],
  addedIds: Set<string>,
): Node[] => {
  const pending = [...addedNodes];
  const ordered: Node[] = [];
  while (pending.length > 0) {
    const readyIndex = pending.findIndex((node) =>
      edges
        .filter((edge) => edge.target === node.id && addedIds.has(edge.source))
        .every((edge) => ordered.some((placed) => placed.id === edge.source)),
    );
    // a cycle among new nodes (LOOP), take the first one
    ordered.push(pending.splice(Math.max(readyIndex, 0), 1)[0]);
  }
  return ordered;
};

// the step that leads into a node, the highest one, as a LOOP below can lead back into it too
const findSourceNode = (
  node: Node,
  edges: Edge[],
  nodeById: Map<string, Node>,
): Node | undefined => {
  const sourceNodes = edges
    .filter((edge) => edge.target === node.id)
    .map((edge) => nodeById.get(edge.source))
    .filter((sourceNode): sourceNode is Node => Boolean(sourceNode));

  return _.minBy(sourceNodes, (sourceNode) => sourceNode.position.y);
};

const getCentredX = (node: Node, sourceNode: Node): number =>
  sourceNode.position.x +
  getNodeDimensions(sourceNode).width / 2 -
  getNodeDimensions(node).width / 2;

const getFollowingNodeIds = (nodeId: string, edges: Edge[]): Set<string> => {
  const reachedIds = new Set<string>();
  const queue = [nodeId];
  while (queue.length > 0) {
    const currentId = queue.shift();
    edges.forEach((edge) => {
      if (edge.source === currentId && !reachedIds.has(edge.target)) {
        reachedIds.add(edge.target);
        queue.push(edge.target);
      }
    });
  }
  return reachedIds;
};

const getCentre = (node: Node) => {
  const { width, height } = getNodeDimensions(node);
  return {
    x: node.position.x + width / 2,
    y: node.position.y + height / 2,
  };
};

// the step a comment sits next to
const getClosestStep = (comment: Node, nodes: Node[]): Node | undefined => {
  const commentCentre = getCentre(comment);
  return _.minBy(
    nodes.filter((node) => node.type !== NODE_TYPE.COMMENT_NODE),
    (node) => {
      const centre = getCentre(node);
      return Math.hypot(centre.x - commentCentre.x, centre.y - commentCentre.y);
    },
  );
};

export const placePatchedWorkflow = (
  proposal: EditProposal,
  currentNodes: Node[],
): AppliedWorkflow => {
  const { compiled } = proposal;
  const proposedNodes = compiled.nodes as Node[];
  const edges = compiled.edges as Edge[];
  const addedIds = new Set(compiled.diff.addedNodeIds);
  const nodeById = new Map(currentNodes.map((node) => [node.id, node]));

  orderAddedNodes(
    proposedNodes.filter((node) => addedIds.has(node.id)),
    edges,
    addedIds,
  ).forEach((addedNode) => {
    const placedNodes = [...nodeById.values()];
    const sourceNode = findSourceNode(addedNode, edges, nodeById);

    if (!sourceNode) {
      const lowestY = Math.max(
        0,
        ...placedNodes.map((node) => node.position.y),
      );
      nodeById.set(addedNode.id, {
        ...addedNode,
        position: { x: 0, y: lowestY + ADDED_NODE_OFFSET_Y },
      });
      return;
    }

    const nodesBelow = placedNodes.filter(
      (node) => node.position.y > sourceNode.position.y,
    );
    // the source's other branches: the new node goes beside them
    const siblingCount = nodesBelow.filter((node) =>
      edges.some(
        (edge) => edge.source === sourceNode.id && edge.target === node.id,
      ),
    ).length;
    const followingNodeIds = getFollowingNodeIds(addedNode.id, edges);
    const movedIds = new Set(
      nodesBelow
        .filter((node) => followingNodeIds.has(node.id))
        .map((node) => node.id),
    );

    placedNodes.forEach((node) => {
      // a comment moves with the step it sits next to
      const step =
        node.type === NODE_TYPE.COMMENT_NODE
          ? getClosestStep(node, placedNodes)
          : node;
      if (!step || !movedIds.has(step.id)) {
        return;
      }
      nodeById.set(node.id, {
        ...node,
        position: {
          x: node.position.x,
          y: node.position.y + ADDED_NODE_OFFSET_Y,
        },
      });
    });
    nodeById.set(addedNode.id, {
      ...addedNode,
      position: {
        x:
          getCentredX(addedNode, sourceNode) +
          siblingCount * ADDED_NODE_OFFSET_X,
        y: sourceNode.position.y + ADDED_NODE_OFFSET_Y,
      },
    });
  });

  // the editor keeps what it owns (position, size, selection), with the new data
  const nodes = proposedNodes.map((node) => ({
    ...(nodeById.get(node.id) || node),
    data: node.data,
  }));
  return { nodes, edges };
};

// second pass of an edit, once the editor measured the added nodes: each
// added node is centred under the node that leads into it
export const recenterAddedNodes = (
  proposal: EditProposal,
  measuredNodes: Node[],
): Node[] => {
  const addedIds = new Set(proposal.compiled.diff.addedNodeIds);
  const edges = proposal.compiled.edges as Edge[];
  const nodeById = new Map(measuredNodes.map((node) => [node.id, node]));

  orderAddedNodes(
    measuredNodes.filter((node) => addedIds.has(node.id)),
    edges,
    addedIds,
  ).forEach((node) => {
    const sourceNode = findSourceNode(node, edges, nodeById);
    if (!sourceNode) {
      return;
    }
    const childCount = edges.filter(
      (edge) => edge.source === sourceNode.id,
    ).length;
    if (childCount > 1) {
      return;
    }
    nodeById.set(node.id, {
      ...node,
      position: { x: getCentredX(node, sourceNode), y: node.position.y },
    });
  });

  return measuredNodes.map((node) => nodeById.get(node.id) || node);
};
