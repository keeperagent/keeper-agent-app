// The exploration browser while the agent records website steps
import { Button, Tooltip } from "antd";
import { useTranslation } from "@/hook";
import type { WorkflowAgentBrowserActivity } from "@/hook/workflowAgent";
import { BrowserActivityWrapper } from "./style";

type ActivityStep = WorkflowAgentBrowserActivity["steps"][number];

const getStepClass = (step: ActivityStep): string => {
  if (step.ok) {
    return "";
  }
  if (step.skipped) {
    return "skipped";
  }
  return "failed";
};

const getStepMark = (step: ActivityStep): string => {
  if (step.ok) {
    return "✓";
  }
  if (step.skipped) {
    return "–";
  }
  return "!";
};

const getFirstSentence = (message: string): string => {
  const match = message.match(/^.+?[.!?](\s|$)/);
  if (match) {
    return match[0].trim();
  }
  return message;
};

type IProps = {
  activity: WorkflowAgentBrowserActivity;
  onStop: () => void;
};

const BrowserActivity = (props: IProps) => {
  const { activity, onStop } = props;
  const { translate } = useTranslation();
  if (!activity.isOpen) {
    return null;
  }

  return (
    <BrowserActivityWrapper>
      <div className="card-header">
        <span className="card-title">
          {translate("workflowAgent.browserRecording")}
        </span>
        <Button size="small" danger onClick={onStop}>
          {translate("workflowAgent.stop")}
        </Button>
      </div>

      <div className="card-body">
        {activity.url && (
          <Tooltip title={activity.url} mouseEnterDelay={0.3}>
            <div className="url">{activity.url}</div>
          </Tooltip>
        )}

        {activity.pickHint && (
          <div className="pick">
            {translate("workflowAgent.browserPickRequest")}{" "}
            <b>{activity.pickHint}</b>
          </div>
        )}

        {activity.steps.length > 0 && (
          <div className="steps-scroll">
            <div className="steps">
              {activity.steps.map((step, index) => (
                <div
                  className={`step ${getStepClass(step)}`}
                  key={`${step.intent}-${index}`}
                >
                  <span className="state">{getStepMark(step)}</span>

                  <div className="step-text">
                    <span>{step.intent}</span>

                    {step.skipped && (
                      <span className="step-reason">
                        {translate("workflowAgent.stepSkippedConnect")}
                      </span>
                    )}

                    {!step.ok && !step.skipped && step.message && (
                      <Tooltip title={step.message} mouseEnterDelay={0.3}>
                        <span className="step-reason">
                          {getFirstSentence(step.message)}
                        </span>
                      </Tooltip>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="hint">
          {translate("workflowAgent.browserNoSigning")}
        </div>
      </div>
    </BrowserActivityWrapper>
  );
};

export default BrowserActivity;
