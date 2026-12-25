// ask_user, submit_plan, validate_graph/patch, propose_graph/patch.
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { safeStringify } from "@/electron/agentCore/utils";
import { TOOL_KEYS } from "@/electron/constant";
import { EdgeKind } from "@/electron/workflowAgent/graph/editorData";
import { OnErrorAction } from "@/electron/workflowAgent/graph/schema";
import type { WorkflowBuildState } from "@/electron/workflowAgent/buildSteps/buildState";
import type { PendingInteractions } from "@/electron/workflowAgent/interaction/pendingInteractions";
import {
  runAskUser,
  runProposeGraph,
  runProposePatch,
  runSubmitPlan,
  runValidateGraph,
  runValidatePatch,
  type BuildContext,
} from "@/electron/workflowAgent/buildSteps/steps";
import type { ProposalPayload } from "@/electron/workflowAgent/proposal";

export type WorkflowBuilderRuntime = {
  state: WorkflowBuildState;
  interactions: PendingInteractions;
  buildContext: BuildContext;
  sendProposal: (proposal: ProposalPayload) => void;
  signal?: AbortSignal;
};

export const askUserTool = (runtime: WorkflowBuilderRuntime) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.ASK_USER,
    description:
      "Ask the user ONCE for every critical missing value (chain, wallet, tokens, amount, recipient, direct node vs website, profile/campaign). " +
      "Never ask about values with a safe default or for secrets. The user types one free text answer. " +
      "Values they do not know must go in needsInput.",
    schema: z.object({
      questions: z
        .string()
        .describe(
          "Markdown, in the user's language: a numbered list of at most 4 short questions, with the choices as bullets under a question. " +
            "Never suggest an amount or an address.",
        ),
    }) as any,
    func: async (input: unknown) => {
      const result = await runAskUser(
        runtime.state,
        runtime.interactions,
        input,
        runtime.signal,
      );
      return safeStringify(result);
    },
  });

const planSchema = z.object({
  sections: z
    .array(
      z.object({
        title: z.string(),
        steps: z.array(
          z.object({
            text: z
              .string()
              .max(160)
              .describe(
                "One short line in plain words, what the step does. No notes for yourself (selectors to record, variables it stores)",
              ),
            type: z.string().optional().describe("Processor type when known"),
            method: z.enum(["direct", "website"]).optional(),
          }),
        ),
      }),
    )
    .min(1),
  variables: z.array(z.string()).optional(),
  assumptions: z
    .array(z.string().max(200))
    .max(3)
    .optional()
    .describe(
      "At most 3: only choices the user could disagree with (e.g. website instead of a direct node). Never repeat what the steps say, never what is always true",
    ),
  risks: z
    .array(z.string().max(200))
    .max(3)
    .optional()
    .describe(
      "At most 3, specific to this workflow: what it spends, and token or dApp dangers. Nothing true of every workflow (e.g. selectors may change)",
    ),
  allowedHosts: z
    .array(z.string())
    .optional()
    .describe(
      "Websites (host names, e.g. jup.ag) the plan will open in the recording browser; allowed once the user approves the plan",
    ),
});

export const submitPlanTool = (runtime: WorkflowBuilderRuntime) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.SUBMIT_PLAN,
    description:
      "Show the plan card (sections of plain-language steps, variables, assumptions, risks) and wait for the user: build, edit or cancel. " +
      "Required before validate_graph.",
    schema: planSchema as any,
    func: async (input: unknown) => {
      const result = await runSubmitPlan(
        runtime.state,
        runtime.interactions,
        input,
        runtime.signal,
      );
      return safeStringify(result);
    },
  });

const looseNodeSchema = z
  .object({
    ref: z.string().describe("Short id: n1, n2, ..."),
    section: z.string().describe("Id of a section in sections"),
    type: z.string().describe("A type from search_processors"),
    name: z.string().describe("What the step does, e.g. 'Swap SOL → USDC'"),
    fields: z
      .record(z.unknown())
      .describe("Only fields get_processor lists, keyed by their path"),
    skipWhen: z
      .object({
        left: z.string(),
        operator: z.enum(["EQUAL", "NOT_EQUAL"]),
        right: z.string(),
      })
      .optional(),
    onError: z.nativeEnum(OnErrorAction).optional(),
    intent: z.string().optional(),
    needsInput: z
      .array(z.string())
      .optional()
      .describe("Field paths the user must fill"),
  })
  .passthrough();

const looseGraphSchema = z
  .object({
    summary: z
      .string()
      .describe("One or two sentences: what the workflow does"),
    variables: z
      .array(z.object({ name: z.string(), description: z.string() }))
      .optional(),
    sections: z.array(z.object({ id: z.string(), title: z.string() })),
    nodes: z.array(looseNodeSchema),
    edges: z.array(
      z.object({
        from: z.string(),
        to: z.string(),
        branch: z.nativeEnum(EdgeKind).optional(),
      }),
    ),
  })
  .passthrough();

export const validateGraphTool = (runtime: WorkflowBuilderRuntime) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.VALIDATE_GRAPH,
    description:
      "Check a WorkflowGraph (the whole workflow, when the canvas is empty). Returns ok, graphHash, errors with a fixHint each, and warnings. " +
      "Fix every error and validate again (3 rounds at most); when ok, call propose_graph with graphHash.",
    schema: z.object({ graph: looseGraphSchema }) as any,
    func: async ({ graph }: { graph: unknown }) => {
      const result = await runValidateGraph(
        runtime.state,
        graph,
        runtime.buildContext,
      );
      return safeStringify(result);
    },
  });

export const validatePatchTool = (runtime: WorkflowBuilderRuntime) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.VALIDATE_PATCH,
    description:
      "Check patch operations on the open workflow (when the canvas already has steps). baseHash = workflowHash from get_current_workflow. " +
      'Each operation has an `action` and its fields, e.g. {action: "rename", nodeId, name}. ' +
      "Actions: add {node, after|before, branch}, update {nodeId, fields}, rename {nodeId, name}, replaceType {nodeId, type, keep}, " +
      "remove {nodeId, reconnect}, connect {source, target, branch}, disconnect {source, target}, setSkip {nodeId, skipWhen|null}. " +
      "Change only what the user asked. When ok, call propose_patch with resultHash.",
    schema: z.object({
      operations: z.array(z.record(z.unknown())).min(1),
      baseHash: z.string(),
    }) as any,
    func: async (input: { operations: unknown; baseHash: string }) => {
      const result = await runValidatePatch(
        runtime.state,
        input,
        runtime.buildContext,
      );
      return safeStringify(result);
    },
  });

export const proposeGraphTool = (runtime: WorkflowBuilderRuntime) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.PROPOSE_GRAPH,
    description:
      "Show the validated workflow to the user for review. Takes only the graphHash validate_graph returned.",
    schema: z.object({ graphHash: z.string() }) as any,
    func: async ({ graphHash }: { graphHash: string }) =>
      safeStringify(
        runProposeGraph(runtime.state, graphHash, runtime.sendProposal),
      ),
  });

export const proposePatchTool = (runtime: WorkflowBuilderRuntime) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.PROPOSE_PATCH,
    description:
      "Show the validated change to the user for review. Takes only the resultHash validate_patch returned.",
    schema: z.object({ resultHash: z.string() }) as any,
    func: async ({ resultHash }: { resultHash: string }) =>
      safeStringify(
        runProposePatch(
          runtime.state,
          resultHash,
          runtime.buildContext,
          runtime.sendProposal,
        ),
      ),
  });

export const createWorkflowBuilderBuildTools = (
  runtime: WorkflowBuilderRuntime,
) => [
  askUserTool(runtime),
  submitPlanTool(runtime),
  validateGraphTool(runtime),
  validatePatchTool(runtime),
  proposeGraphTool(runtime),
  proposePatchTool(runtime),
];
