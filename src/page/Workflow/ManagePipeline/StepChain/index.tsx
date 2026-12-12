import { Fragment } from "react";
import { Tooltip } from "antd";
import { useTranslation } from "@/hook";
import { Status } from "@/component";
import { AgentScheduleStatus, IPipelineStep, StepType } from "@/electron/type";
import { trimText } from "@/service/util";
import { EMPTY_STRING } from "@/config/constant";
import { Wrapper, Connector, StepCard } from "./style";

const statusDotColorMap: Record<string, string> = {
  [AgentScheduleStatus.SUCCESS]: "var(--color-success)",
  [AgentScheduleStatus.ERROR]: "var(--color-error)",
  [AgentScheduleStatus.INTERRUPTED]: "var(--color-error)",
  [AgentScheduleStatus.RUNNING]: "var(--color-blue)",
  [AgentScheduleStatus.RETRYING]: "var(--color-yellow)",
};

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

type IProps = {
  listStep: IPipelineStep[];
};

const StepChain = ({ listStep }: IProps) => {
  const { translate } = useTranslation();

  return (
    <Wrapper>
      {listStep.map((step, index) => {
        const stepType = step.type || StepType.WORKFLOW;
        const isEnabled = step.isEnabled !== false;
        const name =
          stepType === StepType.AGENT
            ? trimText(step.prompt || EMPTY_STRING, 40)
            : step.workflow?.name || EMPTY_STRING;
        const statusColor = step.lastLog?.status
          ? statusDotColorMap[step.lastLog.status]
          : undefined;

        return (
          <Fragment key={step.id || index}>
            <StepCard className={isEnabled ? "" : "disabled"}>
              <div className="top">
                <div className="order">{index + 1}</div>
                <Status
                  content={
                    stepType === StepType.AGENT
                      ? translate("schedule.typeAgent")
                      : translate("schedule.typeWorkflow")
                  }
                  style={stepTypeBadgeStyle[stepType]}
                />

                {statusColor && (
                  <Tooltip title={step.lastLog?.status}>
                    <span
                      className="status-dot"
                      style={{ backgroundColor: statusColor }}
                    />
                  </Tooltip>
                )}
              </div>

              <Tooltip title={name}>
                <div className="name">{name}</div>
              </Tooltip>
            </StepCard>

            {index < listStep.length - 1 && <Connector />}
          </Fragment>
        );
      })}
    </Wrapper>
  );
};

export default StepChain;
