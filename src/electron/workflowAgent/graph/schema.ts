// The rules for what the agent may write
// - WorkflowGraph: a whole new workflow, when the canvas is empty
// - PatchOperation: one edit, when the canvas already has nodes
import _ from "lodash";
import { z } from "zod";
import { COMPARISION_EXPRESSION, WORKFLOW_TYPE } from "@/electron/constant";
import { getCatalogEntry } from "../catalog/registry";
import { EdgeKind } from "./editorData";
import { checkAgentFields, VARIABLE_NAME_PATTERN } from "./fieldCheck";

// the short name the agent gives a new node: "n1", "swap", "check_balance"
const REF_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;
// When to skip a node, e.g. skip when {{STATUS}} EQUAL "done"
const skipConditionSchema = z.strictObject({
  // without a variable the condition would never change
  left: z
    .string()
    .regex(
      /\{\{\s*[A-Za-z_][A-Za-z0-9_]*\s*\}\}/,
      "must read a {{variable}}, e.g. {{NEED_CONNECT}}",
    ),
  operator: z.nativeEnum(COMPARISION_EXPRESSION),
  right: z.string(),
});

// What a node does when it fails.
export enum OnErrorAction {
  CONTINUE = "CONTINUE",
  STOP = "STOP",
  PAUSE = "PAUSE",
  RERUN = "RERUN",
}

// One step, e.g. { ref: "n1", section: "main", type: "OPEN_URL",
//   name: "Open Uniswap", fields: { url: "https://app.uniswap.org" } }
const workflowNodeSchema = z
  .strictObject({
    ref: z.string().regex(REF_PATTERN, "ref must be a short id such as n1"),
    section: z.string().min(1),
    type: z.nativeEnum(WORKFLOW_TYPE),
    name: z.string().min(1).max(80),
    fields: z.record(z.unknown()),
    skipWhen: skipConditionSchema.optional(),
    onError: z.nativeEnum(OnErrorAction).optional(),
    // a note about the step, e.g. "Not tested while recording: ..."
    intent: z.string().max(300).optional(),
    // fields the agent could not fill, so the user must, e.g. ["amount"]
    needsInput: z.array(z.string()).optional(),
  })
  // checks that depend on the node type: its fields come from the catalog
  .superRefine((node, context) => {
    const addIssue = (field: string, message: string) => {
      context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message });
    };
    const entry = getCatalogEntry(node.type);
    if (!entry) {
      addIssue("type", `${node.type} has no catalog entry`);
      return;
    }
    checkAgentFields(entry, node.fields).forEach((problem) => {
      addIssue("fields", problem);
    });
    const agentPaths = entry.agentFields.map((fieldSpec) => fieldSpec.path);
    _.difference(node.needsInput || [], agentPaths).forEach((path) => {
      addIssue("needsInput", `${node.type} has no field "${path}"`);
    });
  });

// A line between two nodes, e.g. { from: "n1", to: "n2", branch: "ERROR" }
const workflowEdgeSchema = z.strictObject({
  from: z.string().min(1),
  to: z.string().min(1),
  branch: z.nativeEnum(EdgeKind).default(EdgeKind.SUCCESS),
});

// A whole new workflow
export const workflowGraphSchema = z
  .strictObject({
    summary: z.string().min(1).max(600),
    variables: z
      .array(
        z.strictObject({
          name: z
            .string()
            .regex(
              VARIABLE_NAME_PATTERN,
              "variable names have no braces or spaces",
            ),
          description: z.string().max(200),
        }),
      )
      .default([]),
    sections: z
      .array(
        z.strictObject({
          id: z.string().min(1),
          title: z.string().min(1).max(80),
        }),
      )
      .min(1),
    nodes: z.array(workflowNodeSchema).min(1),
    edges: z.array(workflowEdgeSchema),
  })
  // checks between the parts: no name is used twice, and every section and
  // node that is mentioned exists
  .superRefine((graph, context) => {
    const addIssue = (path: (string | number)[], message: string) => {
      context.addIssue({ code: z.ZodIssueCode.custom, path, message });
    };
    const sectionIds = new Set<string>();
    graph.sections.forEach((section, index) => {
      if (sectionIds.has(section.id)) {
        addIssue(
          ["sections", index, "id"],
          `duplicate section id "${section.id}"`,
        );
      }
      sectionIds.add(section.id);
    });

    const refs = new Set<string>();
    graph.nodes.forEach((node, index) => {
      if (refs.has(node.ref)) {
        addIssue(["nodes", index, "ref"], `duplicate ref "${node.ref}"`);
      }
      refs.add(node.ref);
      if (!sectionIds.has(node.section)) {
        addIssue(
          ["nodes", index, "section"],
          `unknown section "${node.section}"`,
        );
      }
    });

    const commentRefs = new Set(
      graph.nodes
        .filter((node) => node.type === WORKFLOW_TYPE.COMMENT)
        .map((node) => node.ref),
    );

    graph.edges.forEach((edge, index) => {
      [edge.from, edge.to].forEach((endpoint) => {
        if (!refs.has(endpoint)) {
          addIssue(
            ["edges", index],
            `edge endpoint "${endpoint}" is not a node ref`,
          );
        } else if (commentRefs.has(endpoint)) {
          addIssue(
            ["edges", index],
            `comment node "${endpoint}" cannot be connected`,
          );
        }
      });
      if (edge.from === edge.to) {
        addIssue(
          ["edges", index],
          `node "${edge.from}" cannot connect to itself`,
        );
      }
    });
  });

// One edit of the open workflow. nodeId, source, target, after and before are
// an id from the canvas, or the ref of a node added earlier in the same list.
const patchOperationSchema = z.discriminatedUnion("action", [
  // new node; after "A" puts it between A and the next node
  z.strictObject({
    action: z.literal("add"),
    node: workflowNodeSchema,
    after: z.string().optional(),
    before: z.string().optional(),
    branch: z.nativeEnum(EdgeKind).optional(),
  }),
  // change only these fields
  z.strictObject({
    action: z.literal("update"),
    nodeId: z.string().min(1),
    fields: z.record(z.unknown()),
  }),
  z.strictObject({
    action: z.literal("rename"),
    nodeId: z.string().min(1),
    name: z.string().min(1).max(80),
  }),
  // change the processor; keep lists the fields to keep (default: all it can)
  z.strictObject({
    action: z.literal("replaceType"),
    nodeId: z.string().min(1),
    type: z.nativeEnum(WORKFLOW_TYPE),
    keep: z.array(z.string()).optional(),
  }),
  // reconnect joins the nodes before and after it
  z.strictObject({
    action: z.literal("remove"),
    nodeId: z.string().min(1),
    reconnect: z.boolean().optional(),
  }),
  z.strictObject({
    action: z.literal("connect"),
    source: z.string().min(1),
    target: z.string().min(1),
    branch: z.nativeEnum(EdgeKind).optional(),
  }),
  z.strictObject({
    action: z.literal("disconnect"),
    source: z.string().min(1),
    target: z.string().min(1),
  }),
  // null turns the skip condition off
  z.strictObject({
    action: z.literal("setSkip"),
    nodeId: z.string().min(1),
    skipWhen: skipConditionSchema.nullable(),
  }),
]);

// All edits of one request, applied in order
export const patchOperationsSchema = z.array(patchOperationSchema).min(1);

export type SkipCondition = z.infer<typeof skipConditionSchema>;
export type WorkflowNode = z.infer<typeof workflowNodeSchema>;
export type WorkflowGraph = z.infer<typeof workflowGraphSchema>;
export type PatchOperation = z.infer<typeof patchOperationSchema>;
