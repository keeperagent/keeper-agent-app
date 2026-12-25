// What the agent proposes and the user accepts or discards
import type { CompiledGraph } from "./graph/compile";
import type { CompiledPatch } from "./graph/patch";

export enum ProposalKind {
  REPLACE = "REPLACE", // the whole workflow, for an empty canvas
  EDIT = "EDIT", // only the changes, merged into the canvas
}

export type ReplaceProposal = {
  kind: ProposalKind.REPLACE;
  compiled: CompiledGraph;
  warnings: unknown[];
};

export type EditProposal = {
  kind: ProposalKind.EDIT;
  compiled: CompiledPatch;
  warnings: unknown[];
};

export type ProposalPayload = ReplaceProposal | EditProposal;
