// What ask_user, submit_plan, validate_* and propose_* do
import _ from "lodash";
import { ValidationRule } from "@/electron/workflowAgent/validator/validationRule";
import { redactSecrets } from "@/electron/service/secretGuard";
import { NODE_TYPE, TOOL_KEYS } from "@/electron/constant";
import { patchOperationsSchema, type PatchOperation } from "../graph/schema";
import { compileGraph } from "../graph/compile";
import { hashValue } from "../graph/hash";
import { compilePatch, PatchError, type CompiledPatch } from "../graph/patch";
import {
  createError,
  RuleSeverity,
  runGraphRules,
  toValidationResult,
  validateGraph,
} from "../validator";
import type { Finding, ValidationContext } from "../validator";
import { hashWorkflow } from "../toolOutput/workflowSummary";
import type { WorkflowCanvas } from "../session";
import { ProposalKind, type ProposalPayload } from "../proposal";
import {
  askUserAnswerSchema,
  askUserInputSchema,
  submitPlanAnswerSchema,
  submitPlanInputSchema,
} from "../interaction/schemas";
import {
  InteractionCancelledError,
  InteractionKind,
  PlanDecision,
  type PendingInteractions,
} from "../interaction/pendingInteractions";
import {
  canvasToWorkflowGraph,
  getConnectedIds,
} from "./canvasToWorkflowGraph";
import {
  MAX_VALIDATE_ROUNDS,
  type LastValidated,
  type WorkflowBuildState,
} from "./buildState";

export const MAX_PLAN_SUBMISSIONS = 3;

export type StepResult = Record<string, unknown>;

const formatZodIssues = (
  issues: { path: (string | number)[]; message: string }[],
) =>
  issues
    .slice(0, 10)
    .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);

export const runAskUser = async (
  state: WorkflowBuildState,
  interactions: PendingInteractions,
  input: unknown,
  signal?: AbortSignal,
): Promise<StepResult> => {
  if (state.askedUser) {
    return {
      error:
        "ask_user was already used this turn. Use the answers you have; put anything still missing in needsInput.",
    };
  }
  const parsed = askUserInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Invalid questions",
      issues: formatZodIssues(parsed.error.issues),
    };
  }
  state.askedUser = true;

  try {
    const response = await interactions.request(
      InteractionKind.ASK_USER,
      parsed.data,
      signal,
    );
    const answer = askUserAnswerSchema.parse(response);
    if ("cancelled" in answer) {
      state.end();
      return {
        cancelled: true,
        instruction:
          "The user cancelled. Stop and reply in one short sentence.",
      };
    }
    return {
      answer: redactSecrets(answer.answer).text,
      instruction:
        "Values the user does not know or did not give go in needsInput of the nodes that need them. Never guess them.",
    };
  } catch (err) {
    if (err instanceof InteractionCancelledError) {
      state.end();
      return {
        cancelled: true,
        instruction:
          "The user cancelled. Stop and reply in one short sentence.",
      };
    }
    throw err;
  }
};

export const runSubmitPlan = async (
  state: WorkflowBuildState,
  interactions: PendingInteractions,
  input: unknown,
  signal?: AbortSignal,
): Promise<StepResult> => {
  if (state.planApproved) {
    return { error: "The plan is already approved: build it now." };
  }
  if (state.planSubmissions >= MAX_PLAN_SUBMISSIONS) {
    return {
      error:
        "The plan was submitted too many times. Stop and ask the user to describe the change in chat.",
    };
  }
  const parsed = submitPlanInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Invalid plan",
      issues: formatZodIssues(parsed.error.issues),
    };
  }
  state.planSubmissions += 1;

  try {
    const response = await interactions.request(
      InteractionKind.SUBMIT_PLAN,
      parsed.data,
      signal,
    );
    const answer = submitPlanAnswerSchema.parse(response);
    if (answer.decision === PlanDecision.CANCEL) {
      state.end();
      return {
        decision: PlanDecision.CANCEL,
        instruction:
          "The user cancelled. Stop and reply in one short sentence.",
      };
    }
    if (answer.decision === PlanDecision.EDIT) {
      return {
        decision: PlanDecision.EDIT,
        comment: redactSecrets(answer.comment || "").text,
        instruction:
          "Revise the plan as the user asked and call submit_plan again.",
      };
    }
    state.planApproved = true;
    state.allowedHosts = parsed.data.allowedHosts || [];

    return {
      decision: PlanDecision.BUILD,
      instruction: state.isCanvasEmpty
        ? "Build the WorkflowGraph for this plan, then call validate_graph."
        : "Write the patch operations for this plan, then call validate_patch.",
    };
  } catch (err) {
    if (err instanceof InteractionCancelledError) {
      state.end();
      return {
        decision: PlanDecision.CANCEL,
        instruction:
          "The user cancelled. Stop and reply in one short sentence.",
      };
    }
    throw err;
  }
};

export type BuildContext = {
  getValidationContext: () => Promise<ValidationContext>;
  getCanvas: () => WorkflowCanvas | null;
  workflowVariables?: string[];
};

const toModelFindings = (findings: Finding[]) => ({
  errors: findings
    .filter((finding) => finding.severity === RuleSeverity.ERROR)
    .map((finding) => ({
      rule: finding.ruleId,
      nodeRef: finding.nodeRef,
      message: finding.message,
      fixHint: finding.fixHint || "",
    })),
  warnings: findings
    .filter((finding) => finding.severity === RuleSeverity.WARNING)
    .map((finding) => ({
      rule: finding.ruleId,
      nodeRef: finding.nodeRef,
      message: finding.message,
      fixHint: finding.fixHint || "",
    })),
});

const STOP_VALIDATING = `Validation failed ${MAX_VALIDATE_ROUNDS} times. Stop: explain the remaining problems to the user in plain words and change nothing.`;

const hasRoundsLeft = (state: WorkflowBuildState): boolean =>
  state.validateRounds < MAX_VALIDATE_ROUNDS;

// only a failed validation uses a round
const recordValidation = (
  state: WorkflowBuildState,
  validated: LastValidated,
): void => {
  state.lastValidated = validated;
  if (!validated.ok) {
    state.validateRounds += 1;
  }
};

const getFixInstruction = (
  state: WorkflowBuildState,
  toolName: string,
): string =>
  hasRoundsLeft(state)
    ? `Fix every error using its fixHint, then call ${toolName} again.`
    : STOP_VALIDATING;

// operations that cannot be applied to the workflow
const rejectOperations = (
  state: WorkflowBuildState,
  message: string,
  fixHint: string,
): StepResult => {
  recordValidation(state, { hash: "", ok: false });
  return {
    ok: false,
    errors: [{ rule: ValidationRule.SCHEMA, message, fixHint }],
    warnings: [],
    roundsLeft: MAX_VALIDATE_ROUNDS - state.validateRounds,
    next: getFixInstruction(state, TOOL_KEYS.VALIDATE_PATCH),
  };
};

export const runValidateGraph = async (
  state: WorkflowBuildState,
  input: unknown,
  context: BuildContext,
): Promise<StepResult> => {
  if (!hasRoundsLeft(state)) {
    return { error: STOP_VALIDATING };
  }
  const validationContext = await context.getValidationContext();
  const result = await validateGraph(input, validationContext);
  const compiledGraph =
    result.ok && result.graph
      ? await compileGraph(result.graph, validationContext)
      : undefined;
  const graphHash = hashValue(result.graph || input);
  const modelFindings = toModelFindings([...result.errors, ...result.warnings]);
  recordValidation(state, {
    hash: graphHash,
    ok: result.ok,
    compiledGraph,
    warnings: modelFindings.warnings,
  });

  return {
    ok: result.ok,
    graphHash,
    ...modelFindings,
    roundsLeft: MAX_VALIDATE_ROUNDS - state.validateRounds,
    next: result.ok
      ? "Call propose_graph with this graphHash."
      : getFixInstruction(state, TOOL_KEYS.VALIDATE_GRAPH),
  };
};

const findingKey = (finding: Finding) =>
  `${finding.ruleId}|${finding.nodeRef || ""}|${finding.message}`;

export const runValidatePatch = async (
  state: WorkflowBuildState,
  input: { operations: unknown; baseHash: string },
  context: BuildContext,
): Promise<StepResult> => {
  const canvas = context.getCanvas();
  if (!canvas) {
    return { error: "The canvas is empty: use validate_graph." };
  }
  const currentHash = hashWorkflow(canvas);
  if (input.baseHash !== currentHash) {
    return {
      error:
        "The workflow changed since you read it. Call get_current_workflow again and rebuild the operations on the new version.",
      currentHash,
    };
  }
  if (!hasRoundsLeft(state)) {
    return { error: STOP_VALIDATING };
  }
  const parsedOperations = patchOperationsSchema.safeParse(input.operations);
  if (!parsedOperations.success) {
    return rejectOperations(
      state,
      formatZodIssues(parsedOperations.error.issues).join("; "),
      "Match the patch operation schema.",
    );
  }

  const operations: PatchOperation[] = parsedOperations.data;
  const validationContext = await context.getValidationContext();
  let compiled: CompiledPatch;
  try {
    compiled = await compilePatch(operations, canvas, validationContext);
  } catch (err) {
    if (!(err instanceof PatchError)) {
      throw err;
    }
    return rejectOperations(
      state,
      err.message,
      `Fix operation ${err.operationIndex + 1}.`,
    );
  }
  const graphOptions = { workflowVariables: context.workflowVariables };
  const before = await runGraphRules(
    canvasToWorkflowGraph(canvas, graphOptions),
    validationContext,
  );
  const after = await runGraphRules(
    canvasToWorkflowGraph(
      { nodes: compiled.nodes, edges: compiled.edges },
      graphOptions,
    ),
    validationContext,
  );
  const existingKeys = new Set(before.map(findingKey));
  const findings = [
    ...after.map((finding) =>
      finding.severity === RuleSeverity.ERROR &&
      existingKeys.has(findingKey(finding))
        ? {
            ...finding,
            severity: RuleSeverity.WARNING,
            message: `(already in the workflow) ${finding.message}`,
          }
        : finding,
    ),
    ...findUnconnectedNodes(canvas, compiled),
  ];
  const result = toValidationResult(findings, null);
  const resultHash = hashWorkflow({
    nodes: compiled.nodes,
    edges: compiled.edges,
  });
  const modelFindings = toModelFindings(findings);
  recordValidation(state, {
    hash: resultHash,
    ok: result.ok,
    baseHash: currentHash,
    compiledPatch: compiled,
    warnings: modelFindings.warnings,
  });

  return {
    ok: result.ok,
    resultHash,
    ...modelFindings,
    diff: compiled.diff,
    roundsLeft: MAX_VALIDATE_ROUNDS - state.validateRounds,
    next: result.ok
      ? "Call propose_patch with this resultHash."
      : getFixInstruction(state, TOOL_KEYS.VALIDATE_PATCH),
  };
};

// new nodes that are not connected, and nodes the edit cut off. A node that was
// already unconnected is the user's choice
const findUnconnectedNodes = (
  canvas: WorkflowCanvas,
  compiled: CompiledPatch,
): Finding[] => {
  const alreadyUnconnectedIds = _.difference(
    canvas.nodes.map((node) => node.id),
    [...getConnectedIds(canvas)],
  );
  const connectedIds = getConnectedIds(compiled);
  const startNode = compiled.nodes.find(
    (node) => node.type === NODE_TYPE.START_NODE,
  );
  const refByNodeId = _.invert(compiled.nodeIdByRef);

  return compiled.nodes
    .filter(
      ({ id, type }) =>
        type === NODE_TYPE.CUSTOM_NODE &&
        !connectedIds.has(id) &&
        !alreadyUnconnectedIds.includes(id),
    )
    .map(({ id }) => {
      const nodeRef = refByNodeId[id] || id;
      return {
        ...createError(
          nodeRef,
          `${nodeRef} is not connected: it cannot be reached from the start node`,
          `Add a new node with after: "<id of the step before it>" (after: "${startNode?.id}" for the first step) or before: "<id of the step after it>". Use action "connect" for a node that was there before.`,
        ),
        ruleId: ValidationRule.CONNECTIONS,
      };
    });
};

const checkProposable = (
  state: WorkflowBuildState,
  hash: string,
): string | null => {
  if (state.proposed) {
    return "A proposal was already sent this turn.";
  }
  if (!state.lastValidated?.ok) {
    return "Nothing valid to propose: validate first and fix every error.";
  }
  if (state.lastValidated.hash !== hash) {
    return "This hash is not the last validated one: propose exactly the hash validate returned.";
  }
  return null;
};

export const runProposeGraph = (
  state: WorkflowBuildState,
  graphHash: string,
  send: (proposal: ProposalPayload) => void,
): StepResult => {
  const problem = checkProposable(state, graphHash);
  if (problem) {
    return { error: problem };
  }
  const { compiledGraph, warnings = [] } = state.lastValidated!;
  if (!compiledGraph) {
    return { error: "The canvas already has steps: use propose_patch." };
  }
  send({
    kind: ProposalKind.REPLACE,
    compiled: compiledGraph,
    warnings,
  });
  state.proposed = true;
  state.end();

  return {
    status: "shown",
    instruction:
      "Write the short summary: result, assumptions, what the user must fill in.",
  };
};

export const runProposePatch = (
  state: WorkflowBuildState,
  resultHash: string,
  context: Pick<BuildContext, "getCanvas">,
  send: (proposal: ProposalPayload) => void,
): StepResult => {
  const problem = checkProposable(state, resultHash);
  if (problem) {
    return { error: problem };
  }
  const { compiledPatch, baseHash, warnings = [] } = state.lastValidated!;
  if (!compiledPatch) {
    return { error: "The canvas is empty: use propose_graph." };
  }
  const canvas = context.getCanvas();
  if (!canvas || hashWorkflow(canvas) !== baseHash) {
    return {
      error:
        "The user changed the workflow meanwhile. Call get_current_workflow and validate the operations again.",
    };
  }
  send({
    kind: ProposalKind.EDIT,
    compiled: compiledPatch,
    warnings,
  });
  state.proposed = true;
  state.end();

  return {
    status: "shown",
    instruction:
      "Write the short summary of what changed and what the user must fill in.",
  };
};
