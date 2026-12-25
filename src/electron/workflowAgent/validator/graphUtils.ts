// Graph questions the validator rules ask: which node is first, is there an
// endless loop, and what has surely happened before a node on every path.
import _ from "lodash";
import { WORKFLOW_TYPE } from "@/electron/constant";
import { getCatalogEntry } from "../catalog/registry";
import { EdgeKind } from "../graph/editorData";
import type { WorkflowGraph, WorkflowNode } from "../graph/schema";

type WorkflowEdge = WorkflowGraph["edges"][number];

export const getFlowNodes = (graph: WorkflowGraph): WorkflowNode[] =>
  graph.nodes.filter((node) => node.type !== WORKFLOW_TYPE.COMMENT);

// what the agent wrote in a field, else the field's default
export const getFieldValue = (node: WorkflowNode, path: string): unknown => {
  if (node.fields[path] !== undefined) {
    return node.fields[path];
  }
  return getCatalogEntry(node.type)?.agentFields.find(
    (fieldSpec) => fieldSpec.path === path,
  )?.default;
};

// Success edges out of LOOP nodes: the only edges that may go back.
const listLoopRoundEdges = (graph: WorkflowGraph): WorkflowEdge[] => {
  const loopRefs = graph.nodes
    .filter((node) => node.type === WORKFLOW_TYPE.LOOP)
    .map((node) => node.ref);
  return graph.edges.filter(
    (edge) => loopRefs.includes(edge.from) && edge.branch === EdgeKind.SUCCESS,
  );
};

// the given nodes and every node that comes after them
export const getReachableRefs = (
  graph: WorkflowGraph,
  fromRefs: string[],
): Set<string> => {
  const reachable = new Set(fromRefs);
  // refs added here are also visited by this loop
  for (const ref of reachable) {
    graph.edges
      .filter((edge) => edge.from === ref)
      .forEach((edge) => reachable.add(edge.to));
  }
  return reachable;
};

// the given node and every node that comes before it
export const getRefsBefore = (
  graph: WorkflowGraph,
  ref: string,
): Set<string> => {
  const reversedEdges = graph.edges.map((edge) => ({
    ...edge,
    from: edge.to,
    to: edge.from,
  }));
  return getReachableRefs({ ...graph, edges: reversedEdges }, [ref]);
};

// Round edges that really go back: from their target the LOOP is reached again.
export const listLoopBackEdges = (graph: WorkflowGraph): WorkflowEdge[] =>
  listLoopRoundEdges(graph).filter((edge) =>
    getReachableRefs(graph, [edge.to]).has(edge.from),
  );

const listRefsWithoutIncoming = (
  graph: WorkflowGraph,
  edges: WorkflowEdge[],
): string[] =>
  getFlowNodes(graph)
    .map((node) => node.ref)
    .filter((ref) => !edges.some((edge) => edge.to === ref));

// First nodes of the flow
export const getRootRefs = (graph: WorkflowGraph): string[] => {
  const rootRefs = listRefsWithoutIncoming(graph, graph.edges);
  if (rootRefs.length > 0) {
    return rootRefs;
  }
  return listRefsWithoutIncoming(
    graph,
    _.difference(graph.edges, listLoopBackEdges(graph)),
  );
};

// Every cycle found from the given nodes: the edge that goes back, and the
// refs of the cycle, e.g. ["a", "b", "a"].
const findCycles = (edges: WorkflowEdge[], startRefs: string[]) => {
  const cycles: { edge: WorkflowEdge; refs: string[] }[] = [];
  const doneRefs = new Set<string>();
  const visit = (ref: string, previousRefs: string[]) => {
    if (doneRefs.has(ref)) {
      return;
    }
    const path = [...previousRefs, ref];
    edges
      .filter((edge) => edge.from === ref)
      .forEach((edge) => {
        if (path.includes(edge.to)) {
          const refs = [...path.slice(path.indexOf(edge.to)), edge.to];
          cycles.push({ edge, refs });
        } else {
          visit(edge.to, path);
        }
      });
    doneRefs.add(ref);
  };
  startRefs.forEach((ref) => visit(ref, []));
  return cycles;
};

export const findEndlessCycle = (graph: WorkflowGraph): string[] | null => {
  const edges = _.difference(graph.edges, listLoopRoundEdges(graph));
  const flowRefs = getFlowNodes(graph).map((node) => node.ref);
  return findCycles(edges, flowRefs)[0]?.refs || null;
};

// The flow without the edges that start another round, so it never goes back
// and "before this node" is clear (the first round decides).
const getForwardEdges = (graph: WorkflowGraph): WorkflowEdge[] => {
  const flowRefs = getFlowNodes(graph).map((node) => node.ref);
  const cycles = findCycles(graph.edges, [...getRootRefs(graph), ...flowRefs]);
  return _.difference(
    graph.edges,
    cycles.map((cycle) => cycle.edge),
  );
};

// A skipped node may not have run, so its facts only count for nodes skipped
// under the very same condition: they are stored as "fact|<skip condition>".
const getSkipKey = (node: WorkflowNode): string | null =>
  node.skipWhen
    ? `${node.skipWhen.left}|${node.skipWhen.operator}|${node.skipWhen.right}`
    : null;

export const hasGuaranteedFact = (
  facts: Set<string> | undefined,
  fact: string,
  node: WorkflowNode,
): boolean => {
  if (!facts) {
    return false;
  }
  const skipKey = getSkipKey(node);
  return facts.has(fact) || Boolean(skipKey && facts.has(`${fact}|${skipKey}`));
};

// For each node: what has surely happened before it, on EVERY path to it.
// E.g. a swap that uses {{PRICE}} is refused if one path to it never sets PRICE.
export const computeGuaranteedFacts = (
  graph: WorkflowGraph,
  initialFacts: string[],
  getProducedFacts: (node: WorkflowNode) => string[],
): Map<string, Set<string>> => {
  const edges = getForwardEdges(graph);
  const nodeByRef = new Map(graph.nodes.map((node) => [node.ref, node]));
  const factsByRef = new Map<string, Set<string>>();

  const getFactsAfter = (edge: WorkflowEdge): string[] => {
    const facts = [...getFactsBefore(edge.from)];
    if (edge.branch === EdgeKind.ERROR) {
      return facts;
    }
    const node = nodeByRef.get(edge.from) as WorkflowNode;
    const skipKey = getSkipKey(node);
    const newFacts = getProducedFacts(node).map((fact) =>
      skipKey ? `${fact}|${skipKey}` : fact,
    );
    return [...facts, ...newFacts];
  };

  // true on every edge into the node; the first node has only the initial facts
  const getFactsBefore = (ref: string): Set<string> => {
    const knownFacts = factsByRef.get(ref);
    if (knownFacts) {
      return knownFacts;
    }
    const incomingEdges = edges.filter((edge) => edge.to === ref);
    const facts = new Set(
      incomingEdges.length > 0
        ? _.intersection(...incomingEdges.map(getFactsAfter))
        : initialFacts,
    );
    factsByRef.set(ref, facts);
    return facts;
  };

  getFlowNodes(graph).forEach((node) => getFactsBefore(node.ref));
  return factsByRef;
};

// every string inside a value: the value itself, list items, item values
const listStringsIn = (value: unknown): string[] => {
  if (typeof value === "string") {
    return [value];
  }
  if (value && typeof value === "object") {
    return Object.values(value).flatMap((item) => listStringsIn(item));
  }
  return [];
};

const VARIABLE_REFERENCE_PATTERN = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;

// names of the {{variables}} in a value: "Buy {{AMOUNT}}" → ["AMOUNT"]
export const findVariableReferences = (value: unknown): string[] =>
  listStringsIn(value).flatMap((text) =>
    [...text.matchAll(VARIABLE_REFERENCE_PATTERN)].map((match) => match[1]),
  );

// every string the agent wrote for a node, with where it came from
export const listNodeStrings = (
  node: WorkflowNode,
): { path: string; value: string }[] => {
  const strings: { path: string; value: string }[] = [
    { path: "name", value: node.name },
  ];
  Object.entries(node.fields).forEach(([fieldPath, value]) => {
    listStringsIn(value).forEach((text) =>
      strings.push({ path: fieldPath, value: text }),
    );
  });
  if (node.skipWhen) {
    strings.push({ path: "skipWhen.left", value: node.skipWhen.left });
    strings.push({ path: "skipWhen.right", value: node.skipWhen.right });
  }
  if (node.intent) {
    strings.push({ path: "intent", value: node.intent });
  }
  return strings;
};
