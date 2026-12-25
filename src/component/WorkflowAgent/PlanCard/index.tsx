import { Button } from "antd";
import { useTranslation } from "@/hook";
import type {
  SubmitPlanAnswer,
  SubmitPlanInput,
} from "@/electron/workflowAgent/interaction/schemas";
import { PlanDecision } from "@/electron/workflowAgent/interaction/pendingInteractions";
import { PlanCardWrapper } from "./style";

type IProps = {
  plan: SubmitPlanInput;
  onSubmit: (answer: SubmitPlanAnswer) => void;
};

const PlanCard = (props: IProps) => {
  const { plan, onSubmit } = props;
  const { translate } = useTranslation();
  const sections = plan?.sections || [];
  const stepCount = sections.reduce(
    (total, section) => total + section.steps.length,
    0,
  );

  return (
    <PlanCardWrapper>
      <div className="card-header">
        <span className="card-title">{translate("workflowAgent.plan")}</span>
        <span className="count">
          {sections.length} {translate("workflowAgent.sections")} · {stepCount}{" "}
          {translate("workflowAgent.steps")}
        </span>
      </div>

      <div className="card-body plan-scroll">
        {sections.map((section, sectionIndex) => (
          <div className="section" key={`${section.title}-${sectionIndex}`}>
            <div className="section-title">
              {sectionIndex + 1}. {section.title}
            </div>
            {section.steps.map((step, stepIndex) => (
              <div className="step" key={stepIndex}>
                <span>{step.text}</span>
              </div>
            ))}
          </div>
        ))}

        {plan?.variables?.length > 0 && (
          <div className="extra">
            <span className="label">
              {translate("workflowAgent.variables")}:
            </span>{" "}
            {plan.variables.join(" · ")}
          </div>
        )}

        {plan?.allowedHosts?.length > 0 && (
          <div className="extra">
            <span className="label">
              {translate("workflowAgent.websites")}:
            </span>{" "}
            {plan.allowedHosts.join(" · ")}
          </div>
        )}

        {plan?.assumptions?.length > 0 && (
          <div className="extra">
            <div className="label">
              {translate("workflowAgent.assumptions")}
            </div>
            {plan.assumptions.map((assumption) => (
              <div key={assumption}>• {assumption}</div>
            ))}
          </div>
        )}
      </div>

      {plan?.risks?.length > 0 && (
        <div className="risks">
          <div className="label">{translate("workflowAgent.risks")}</div>
          {plan.risks.map((risk) => (
            <div key={risk}>🔒 {risk}</div>
          ))}
        </div>
      )}

      <div className="card-footer">
        <Button
          size="small"
          onClick={() => onSubmit({ decision: PlanDecision.CANCEL })}
        >
          {translate("cancel")}
        </Button>

        <Button
          size="small"
          type="primary"
          onClick={() => onSubmit({ decision: PlanDecision.BUILD })}
        >
          {translate("workflowAgent.build")}
        </Button>
      </div>
    </PlanCardWrapper>
  );
};

export default PlanCard;
