import type { CompiledGraph } from "../graph/compile";
import type { CompiledPatch } from "../graph/patch";

export const MAX_VALIDATE_ROUNDS = 3;
export const MAX_TOOL_CALLS = 60;

export type LastValidated = {
  hash: string;
  ok: boolean;
  compiledGraph?: CompiledGraph; // new workflow
  compiledPatch?: CompiledPatch; // changes to an existing workflow
  baseHash?: string;
  warnings?: unknown[];
};

export class WorkflowBuildState {
  contextLoaded = false;
  askedUser = false;
  planSubmissions = 0;
  planApproved = false;
  lastValidated?: LastValidated;
  validateRounds = 0;
  toolCalls = 0;
  proposed = false;
  // set when the user cancelled ask_user/submit_plan or the proposal was sent
  ended = false;
  browserSessionId?: string;
  // hosts the user approved in the plan card
  allowedHosts: string[] = [];

  constructor(readonly isCanvasEmpty: boolean) {}

  end(): void {
    this.ended = true;
  }
}
