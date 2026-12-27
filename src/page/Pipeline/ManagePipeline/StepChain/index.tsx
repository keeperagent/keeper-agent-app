import { Fragment } from "react";
import { Tooltip } from "antd";
import { connect } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useTranslation, useIsTruncated, useLastInRowIndices } from "@/hook";
import { RunResult, Status, StepRunInfo } from "@/component";
import { onShowFullText } from "@/component/ListItemCell";
import { RootState } from "@/redux/store";
import { IAgentProfile, IPipelineStep, StepType } from "@/electron/type";
import { EMPTY_STRING } from "@/config/constant";
import { LLM_PROVIDERS } from "@/config/llmProviders";
import {
  Wrapper,
  CardSlot,
  Connector,
  NextStepBadge,
  StepCard,
  ProviderBadge,
} from "./style";

const stepTypeBadgeStyle: Record<
  string,
  { background: string; color: string }
> = {
  [StepType.WORKFLOW]: {
    background: "var(--background-pink)",
    color: "var(--color-pink)",
  },
  [StepType.AGENT]: {
    background: "var(--background-blue)",
    color: "var(--color-blue)",
  },
};

type ICardProps = {
  step: IPipelineStep;
  index: number;
  currentStepId?: number;
  listAgentProfile: IAgentProfile[];
};

const PipelineStepCard = ({
  step,
  index,
  currentStepId,
  listAgentProfile,
}: ICardProps) => {
  const { translate } = useTranslation();
  const navigate = useNavigate();

  const onViewWorkflow = (workflowId?: number) => {
    if (!workflowId) {
      return;
    }
    navigate(`/dashboard/workflow?workflowId=${workflowId}`);
  };

  const stepType = step.type || StepType.WORKFLOW;
  const isEnabled = step.isEnabled !== false;
  const isCurrentStep = Boolean(currentStepId && step.id === currentStepId);
  const name =
    stepType === StepType.AGENT
      ? step.prompt || EMPTY_STRING
      : step.workflow?.name || EMPTY_STRING;
  const [nameRef, isNameTruncated] = useIsTruncated<HTMLDivElement>([name]);

  const agentProfile = step.agentProfileId
    ? listAgentProfile?.find((profile) => profile.id === step.agentProfileId) ||
      null
    : null;
  const currentProvider =
    LLM_PROVIDERS.find(
      (provider) =>
        provider.key === (agentProfile?.llmProvider || step.llmProvider),
    ) || LLM_PROVIDERS[0];

  const nameEl = (
    <div
      ref={nameRef}
      className={`name${stepType === StepType.AGENT ? " prompt" : ""}${stepType === StepType.WORKFLOW && step.workflowId ? " clickable" : ""}`}
      onClick={() =>
        stepType === StepType.WORKFLOW && onViewWorkflow(step.workflowId!)
      }
    >
      {name}
    </div>
  );

  return (
    <StepCard
      className={`${isEnabled ? "" : "disabled"} ${isCurrentStep ? "current-step" : ""}`}
    >
      <div className="top">
        <div className="order">{index + 1}</div>
        <div className="right-group">
          {stepType === StepType.AGENT && (
            <ProviderBadge>
              <img src={currentProvider.icon} alt={currentProvider.label} />
              <span onMouseEnter={onShowFullText}>
                {agentProfile?.name || currentProvider.label}
              </span>
            </ProviderBadge>
          )}

          <Status
            content={
              stepType === StepType.AGENT
                ? translate("schedule.typeAgent")
                : translate("schedule.typeWorkflow")
            }
            style={stepTypeBadgeStyle[stepType]}
          />
        </div>
      </div>

      {stepType === StepType.WORKFLOW && (
        <div className="label">{`${translate("sidebar.workflow")}:`}</div>
      )}
      {isNameTruncated ? <Tooltip title={name}>{nameEl}</Tooltip> : nameEl}

      <div className="last-run">
        {step.lastLog ? (
          <StepRunInfo lastLog={step.lastLog}>
            <span>
              <RunResult run={step.lastLog} listRunning={[]} isTitleHidden />
            </span>
          </StepRunInfo>
        ) : (
          EMPTY_STRING
        )}
      </div>
    </StepCard>
  );
};

type IProps = {
  listStep: IPipelineStep[];
  currentStepId?: number;
  listAgentProfile: IAgentProfile[];
};

const StepChain = ({ listStep, currentStepId, listAgentProfile }: IProps) => {
  const [containerRef, registerCardRef, lastInRowIndices] =
    useLastInRowIndices<HTMLDivElement>(listStep.length);

  return (
    <Wrapper ref={containerRef}>
      {listStep.map((step, index) => {
        const isLastOverall = index === listStep.length - 1;
        const isLastInRow = lastInRowIndices.has(index);

        return (
          <Fragment key={step.id || index}>
            <CardSlot ref={registerCardRef(index)}>
              <PipelineStepCard
                step={step}
                index={index}
                currentStepId={currentStepId}
                listAgentProfile={listAgentProfile}
              />
            </CardSlot>

            {!isLastOverall &&
              (isLastInRow ? (
                <NextStepBadge>
                  <div className="line" />
                  <span className="number">{index + 2}</span>
                </NextStepBadge>
              ) : (
                <Connector />
              ))}
          </Fragment>
        );
      })}
    </Wrapper>
  );
};

export default connect((state: RootState) => ({
  listAgentProfile: state?.AgentProfile?.listAgentProfile || [],
}))(StepChain);
