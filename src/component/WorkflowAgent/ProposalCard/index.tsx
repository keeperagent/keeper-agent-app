// Proposal card: what the agent built or changed
import { Fragment, ReactNode, useMemo } from "react";
import { Alert, Button } from "antd";
import { useTranslation } from "@/hook";
import {
  ProposalKind,
  type ProposalPayload,
} from "@/electron/workflowAgent/proposal";
import { summarizeProposal, type ProposalCounts } from "../summarizeProposal";
import { ProposalCardWrapper } from "./style";

type IProps = {
  proposal: ProposalPayload;
  isStale?: boolean;
  onAccept: () => void;
  onDiscard: () => void;
};

type CountPart = {
  key: string;
  labelKey: string;
  count: number;
  className: string;
};

// "2 added · 1 changed": only the counts that are not zero
const getPatchParts = (counts: ProposalCounts): CountPart[] =>
  [
    {
      key: "added",
      labelKey: "workflowAgent.proposal_added",
      count: counts.added,
      className: "added",
    },
    {
      key: "changed",
      labelKey: "workflowAgent.proposal_changed",
      count: counts.changed,
      className: "changed",
    },
    {
      key: "removed",
      labelKey: "workflowAgent.proposal_removed",
      count: counts.removed,
      className: "removed",
    },
  ].filter((part) => part.count > 0);

type RowProps = {
  mark: string;
  className?: string;
  children: ReactNode;
};

const ProposalRow = ({ mark, className, children }: RowProps) => (
  <div className={`row ${className || ""}`}>
    <span className="mark">{mark}</span>
    <span className="row-text">{children}</span>
  </div>
);

const ProposalCard = (props: IProps) => {
  const { proposal, isStale, onAccept, onDiscard } = props;
  const { translate } = useTranslation();
  const counts = useMemo(() => summarizeProposal(proposal), [proposal]);
  const patchParts = getPatchParts(counts);

  const getPlural = (count: number, singularKey: string, pluralKey: string) =>
    translate(count === 1 ? singularKey : pluralKey);

  return (
    <ProposalCardWrapper>
      <div className="card-header">
        <span className="card-title">
          {proposal.kind === ProposalKind.REPLACE
            ? translate("workflowAgent.proposalCreate")
            : translate("workflowAgent.proposalEdit")}
        </span>

        <span className="counts">
          {proposal.kind === ProposalKind.REPLACE && (
            <span>
              {counts.nodes} {translate("workflowAgent.nodes")} ·{" "}
              {counts.sections} {translate("workflowAgent.sections")}
            </span>
          )}

          {proposal.kind === ProposalKind.EDIT &&
            patchParts.map((part, index) => (
              <Fragment key={part.key}>
                {index > 0 && <span className="separator">·</span>}
                <span>
                  <span className={part.className}>{part.count}</span>{" "}
                  {translate(part.labelKey)}
                </span>
              </Fragment>
            ))}
        </span>
      </div>

      <div className="card-body">
        {proposal.kind === ProposalKind.EDIT && counts.edges > 0 && (
          <ProposalRow mark="↔" className="muted">
            {counts.edges}{" "}
            {getPlural(
              counts.edges,
              "workflowAgent.connectionChanged",
              "workflowAgent.connectionsChanged",
            )}
          </ProposalRow>
        )}

        {proposal.kind === ProposalKind.EDIT &&
          patchParts.length === 0 &&
          counts.edges === 0 && (
            <div className="muted">
              {translate("workflowAgent.proposalNoChanges")}
            </div>
          )}

        {counts.needsInput > 0 && (
          <ProposalRow mark="!" className="needs-input">
            {counts.needsInput}{" "}
            {getPlural(
              counts.needsInput,
              "workflowAgent.nodeNeedsInput",
              "workflowAgent.nodesNeedInput",
            )}
          </ProposalRow>
        )}

        {counts.funds > 0 && (
          <ProposalRow mark="🔒">
            {counts.funds}{" "}
            {getPlural(
              counts.funds,
              "workflowAgent.nodeMovesFunds",
              "workflowAgent.nodesMoveFunds",
            )}
          </ProposalRow>
        )}

        {counts.setupIssues.map((issue) => (
          <ProposalRow mark="⚠" key={issue}>
            {issue}
          </ProposalRow>
        ))}

        {counts.warnings.map((warning) => (
          <ProposalRow mark="•" className="muted" key={warning}>
            {warning}
          </ProposalRow>
        ))}

        {isStale && (
          <Alert
            type="warning"
            showIcon
            message={translate("workflowAgent.staleProposal")}
          />
        )}
      </div>

      <div className="card-footer">
        <Button size="small" onClick={onDiscard}>
          {translate("workflowAgent.discard")}
        </Button>

        <Button
          size="small"
          type="primary"
          disabled={isStale}
          onClick={onAccept}
        >
          {translate("workflowAgent.accept")}
        </Button>
      </div>
    </ProposalCardWrapper>
  );
};

export default ProposalCard;
