import { Fragment } from "react";
import { Tooltip } from "antd";
import { useNavigate } from "react-router-dom";
import { useTranslation, useIsTruncated, useLastInRowIndices } from "@/hook";
import { RunResult, Status, StepRunInfo } from "@/component";
import { onShowFullText } from "@/component/ListItemCell";
import { IScheduleStep, ScheduleStepTargetType } from "@/electron/type";
import { EMPTY_STRING, CAMPAIGN_VIEW_MODE } from "@/config/constant";
import { Wrapper, CardSlot, Connector, NextStepBadge, StepCard } from "./style";

const targetTypeBadgeStyle: Record<
  string,
  { background: string; color: string }
> = {
  [ScheduleStepTargetType.WORKFLOW]: {
    background: "var(--background-pink)",
    color: "var(--color-pink)",
  },
  [ScheduleStepTargetType.PIPELINE]: {
    background: "var(--background-blue)",
    color: "var(--color-blue)",
  },
};

type ICardProps = {
  scheduleStep: IScheduleStep;
  index: number;
};

const ScheduleStepCard = ({ scheduleStep, index }: ICardProps) => {
  const { translate } = useTranslation();
  const navigate = useNavigate();
  const [nameRef, isNameTruncated] = useIsTruncated<HTMLDivElement>();

  const targetType = scheduleStep.targetType || ScheduleStepTargetType.WORKFLOW;

  const onViewCampaign = (campaignId?: number | null) => {
    if (!campaignId) {
      return;
    }
    navigate(
      `/dashboard/campaign?campaignId=${campaignId}&mode=${CAMPAIGN_VIEW_MODE.VIEW_PROFILE}`,
    );
  };

  const onViewTarget = () => {
    if (!scheduleStep.targetId) {
      return;
    }
    if (targetType === ScheduleStepTargetType.PIPELINE) {
      navigate(`/dashboard/pipeline?pipelineId=${scheduleStep.targetId}`);
      return;
    }
    if (!scheduleStep.campaignId) {
      return;
    }
    navigate(
      `/dashboard/campaign?campaignId=${scheduleStep.campaignId}&workflowId=${scheduleStep.targetId}&mode=${CAMPAIGN_VIEW_MODE.VIEW_WORKFLOW}`,
    );
  };

  const isEnabled = scheduleStep.isEnabled !== false;
  const targetName =
    targetType === ScheduleStepTargetType.PIPELINE
      ? scheduleStep.targetPipeline?.name
      : scheduleStep.targetWorkflow?.name;

  const nameEl = (
    <div
      ref={nameRef}
      className={`name${scheduleStep.targetId ? " clickable" : ""}`}
      onClick={onViewTarget}
    >
      {targetName || EMPTY_STRING}
    </div>
  );

  return (
    <StepCard className={isEnabled ? "" : "disabled"}>
      <div className="top">
        <div className="order">{index + 1}</div>
        <div className="right-group">
          <Status
            content={
              targetType === ScheduleStepTargetType.PIPELINE
                ? translate("pipeline.pipeline")
                : translate("schedule.typeWorkflow")
            }
            style={targetTypeBadgeStyle[targetType]}
          />
        </div>
      </div>

      {isNameTruncated ? (
        <Tooltip title={targetName}>{nameEl}</Tooltip>
      ) : (
        nameEl
      )}

      {scheduleStep.campaign?.name && (
        <div className="campaign" onMouseEnter={onShowFullText}>
          {`${translate("sidebar.campaign")}: `}
          <span
            className="campaign-name"
            onClick={() => onViewCampaign(scheduleStep.campaignId)}
          >
            {scheduleStep.campaign.name}
          </span>
        </div>
      )}

      <div className="last-run">
        {scheduleStep.lastLog ? (
          <StepRunInfo lastLog={scheduleStep.lastLog}>
            <span>
              <RunResult
                run={scheduleStep.lastLog}
                listRunning={[]}
                isTitleHidden
              />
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
  listStep: IScheduleStep[];
};

const StepChain = ({ listStep }: IProps) => {
  const [containerRef, registerCardRef, lastInRowIndices] =
    useLastInRowIndices<HTMLDivElement>(listStep.length);

  return (
    <Wrapper ref={containerRef}>
      {listStep.map((scheduleStep, index) => {
        const isLastOverall = index === listStep.length - 1;
        const isLastInRow = lastInRowIndices.has(index);

        return (
          <Fragment key={scheduleStep.id || index}>
            <CardSlot ref={registerCardRef(index)}>
              <ScheduleStepCard scheduleStep={scheduleStep} index={index} />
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

export default StepChain;
