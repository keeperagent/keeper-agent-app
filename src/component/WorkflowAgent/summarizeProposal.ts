// Counts shown on the proposal card
import { ValidationRule } from "@/electron/workflowAgent/validator/validationRule";
import { NODE_TYPE } from "@/electron/constant";
import {
  ProposalKind,
  type ProposalPayload,
} from "@/electron/workflowAgent/proposal";

export type ProposalCounts = {
  nodes: number;
  sections: number;
  added: number;
  changed: number;
  removed: number;
  // connections added or removed
  edges: number;
  needsInput: number;
  funds: number;
  setupIssues: string[];
  warnings: string[];
};

const FLOW_NODE_EXCLUDED = new Set<string>([
  NODE_TYPE.START_NODE,
  NODE_TYPE.END_NODE,
  NODE_TYPE.COMMENT_NODE,
]);

export const summarizeProposal = (
  proposal: ProposalPayload,
): ProposalCounts => {
  const { badges: allBadges } = proposal.compiled;
  // an edit warns only about what it adds or changes, not the processors it leaves untouched
  const touchedIds =
    proposal.kind === ProposalKind.EDIT
      ? new Set([
          ...proposal.compiled.diff.addedNodeIds,
          ...proposal.compiled.diff.changedNodes.map((change) => change.nodeId),
        ])
      : null;
  const badges = touchedIds
    ? allBadges.filter((badge) => touchedIds.has(badge.nodeId))
    : allBadges;
  const warnings = (proposal.warnings || []) as {
    rule?: string;
    message?: string;
  }[];

  const counts: ProposalCounts = {
    nodes: proposal.compiled.nodes.filter(
      (node) => !FLOW_NODE_EXCLUDED.has(String(node.type)),
    ).length,
    sections: 0,
    added: 0,
    changed: 0,
    removed: 0,
    edges: 0,
    needsInput: badges.filter((badge) => badge.kinds.includes("needsInput"))
      .length,
    funds: badges.filter((badge) => badge.kinds.includes("funds")).length,
    setupIssues: [...new Set(badges.flatMap((badge) => badge.setupIssues))],
    warnings: warnings
      .filter((warning) => warning?.rule !== ValidationRule.STEP_NOT_READY)
      .map((warning) => warning?.message || String(warning))
      .filter(Boolean),
  };

  if (proposal.kind === ProposalKind.REPLACE) {
    counts.sections = proposal.compiled.sections.length;
  } else {
    counts.added = proposal.compiled.diff.addedNodeIds.length;
    counts.changed = proposal.compiled.diff.changedNodes.length;
    counts.removed = proposal.compiled.diff.removedNodeIds.length;
    counts.edges =
      proposal.compiled.diff.addedEdges.length +
      proposal.compiled.diff.removedEdges.length;
  }

  return counts;
};
