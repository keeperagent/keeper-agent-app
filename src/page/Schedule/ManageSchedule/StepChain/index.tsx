import { Fragment } from "react";
import { Tooltip } from "antd";
import { useTranslation } from "@/hook";
import { Status } from "@/component";
import { IScheduleStep, ScheduleStepTargetType } from "@/electron/type";
import { EMPTY_STRING } from "@/config/constant";
import { Wrapper, Connector, StepCard } from "./style";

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

type IProps = {
  listStep: IScheduleStep[];
};

const StepChain = ({ listStep }: IProps) => {
  const { translate } = useTranslation();

  return (
    <Wrapper>
      {listStep.map((scheduleStep, index) => {
        const targetType =
          scheduleStep.targetType || ScheduleStepTargetType.WORKFLOW;
        const isEnabled = scheduleStep.isEnabled !== false;
        const targetName =
          targetType === ScheduleStepTargetType.PIPELINE
            ? scheduleStep.targetPipeline?.name
            : scheduleStep.targetWorkflow?.name;

        return (
          <Fragment key={scheduleStep.id || index}>
            <StepCard className={isEnabled ? "" : "disabled"}>
              <div className="top">
                <div className="order">{index + 1}</div>
                <Status
                  content={
                    targetType === ScheduleStepTargetType.PIPELINE
                      ? translate("pipeline.pipeline")
                      : translate("schedule.typeWorkflow")
                  }
                  style={targetTypeBadgeStyle[targetType]}
                />
              </div>

              <Tooltip title={targetName}>
                <div className="name">{targetName || EMPTY_STRING}</div>
              </Tooltip>

              {scheduleStep.campaign?.name && (
                <div className="campaign">{scheduleStep.campaign.name}</div>
              )}
            </StepCard>

            {index < listStep.length - 1 && <Connector />}
          </Fragment>
        );
      })}
    </Wrapper>
  );
};

export default StepChain;
