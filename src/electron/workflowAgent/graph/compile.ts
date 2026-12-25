// compileGraph: WorkflowGraph → editor nodes/edges
import { NODE_TYPE, WORKFLOW_TYPE } from "@/electron/constant";
import type { IWorkflowVariable } from "@/electron/type";
import { getCatalogEntry } from "../catalog/registry";
import type { CatalogEntry } from "../catalog/types";
import {
  EdgeKind,
  createEditorEdge,
  createEditorNode,
  type EditorEdge,
  type EditorNode,
} from "./editorData";
import {
  buildNodeConfig,
  toNodeBadge,
  type NodeBadge,
  type NodeConfigContext,
} from "./nodeConfig";
import type { WorkflowGraph } from "./schema";
import { getFlowNodes, getRootRefs } from "../validator/graphUtils";

export type CompiledSection = {
  commentNodeId: string;
  nodeIds: string[];
};

export type CompiledGraph = {
  nodes: EditorNode[];
  edges: EditorEdge[];
  badges: NodeBadge[];
  sections: CompiledSection[];
  // merged by the renderer into Workflow.listVariable
  variables: IWorkflowVariable[];
};

export const compileGraph = async (
  graph: WorkflowGraph,
  context: NodeConfigContext = {},
): Promise<CompiledGraph> => {
  const startNode = createEditorNode(NODE_TYPE.START_NODE);
  const endNode = createEditorNode(NODE_TYPE.END_NODE);
  const hasEdge = (ref: string, kind: EdgeKind): boolean =>
    graph.edges.some((edge) => edge.from === ref && edge.branch === kind);

  // 1. one editor node per step
  const nodeByRef = new Map<string, EditorNode>();
  const badges: NodeBadge[] = [];
  for (const workflowNode of graph.nodes) {
    const entry = getCatalogEntry(workflowNode.type) as CatalogEntry;
    const result = await buildNodeConfig(
      {
        ...workflowNode,
        entry,
        hasErrorEdge: hasEdge(workflowNode.ref, EdgeKind.ERROR),
      },
      context,
    );
    const node = createEditorNode(entry.nodeType, {
      config: result.config,
      version: entry.version,
    });
    nodeByRef.set(workflowNode.ref, node);
    badges.push(toNodeBadge(node.id, entry, result));
  }
  // the validator made sure every ref exists
  const getNode = (ref: string): EditorNode => nodeByRef.get(ref) as EditorNode;

  // 2. one comment node per section, used as its title
  const commentEntry = getCatalogEntry(WORKFLOW_TYPE.COMMENT) as CatalogEntry;
  const commentNodes: EditorNode[] = [];
  const sections: CompiledSection[] = [];
  for (const section of graph.sections) {
    const result = await buildNodeConfig(
      {
        entry: commentEntry,
        name: section.title,
        fields: { content: section.title },
      },
      context,
    );
    const commentNode = createEditorNode(NODE_TYPE.COMMENT_NODE, {
      config: result.config,
      version: commentEntry.version,
    });
    commentNodes.push(commentNode);
    sections.push({
      commentNodeId: commentNode.id,
      nodeIds: graph.nodes
        .filter((node) => node.section === section.id)
        .map((node) => getNode(node.ref).id),
    });
  }

  // 3. edges: START → first step, the agent's edges, last steps → END
  const edges: EditorEdge[] = [];
  const connect = (source: EditorNode, target: EditorNode, kind: EdgeKind) => {
    edges.push(createEditorEdge(source, target.id, kind));
  };

  // the validator made sure there is exactly one first step
  const [rootRef] = getRootRefs(graph);
  connect(startNode, getNode(rootRef), EdgeKind.SUCCESS);
  graph.edges.forEach((edge) => {
    connect(getNode(edge.from), getNode(edge.to), edge.branch);
  });
  getFlowNodes(graph).forEach(({ ref, type }) => {
    if (!hasEdge(ref, EdgeKind.SUCCESS)) {
      connect(getNode(ref), endNode, EdgeKind.SUCCESS);
    }
    // a LOOP goes on through its error edge when all rounds are done
    if (type === WORKFLOW_TYPE.LOOP && !hasEdge(ref, EdgeKind.ERROR)) {
      connect(getNode(ref), endNode, EdgeKind.ERROR);
    }
  });

  return {
    nodes: [startNode, ...nodeByRef.values(), ...commentNodes, endNode],
    edges,
    badges,
    sections,
    variables: graph.variables.map((variable) => ({
      variable: variable.name,
      label: variable.description,
      value: "",
    })),
  };
};
