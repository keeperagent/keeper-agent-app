import { Button } from "antd";
import { CheckIcon, SparkleIcon, WalletIcon } from "@/component/Icon";
import { useTranslation } from "@/hook";
import { getStepText, IStep, StepKey } from "../util";
import { Wrapper } from "./style";

type IProps = {
  step: IStep;
  onClick: () => void;
};

const OptionalCard = ({ step, onClick }: IProps) => {
  const { translate } = useTranslation();
  const { title, description, button } = getStepText(step);
  const StepIcon = step.key === StepKey.AI ? SparkleIcon : WalletIcon;

  return (
    <Wrapper>
      <div className="title">
        <StepIcon width={16} height={16} color="currentColor" />
        <span>{translate(title)}</span>
      </div>
      <p className="description">{translate(description)}</p>

      {step.isDone ? (
        <div className="done">
          <CheckIcon width={16} height={16} color="var(--color-success)" />
          <span>{translate("welcome.done")}</span>
        </div>
      ) : (
        <Button size="small" className="button" onClick={onClick}>
          {translate(button)}
        </Button>
      )}
    </Wrapper>
  );
};

export default OptionalCard;
