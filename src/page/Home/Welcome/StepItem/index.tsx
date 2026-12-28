import { ReactNode } from "react";
import { CheckIcon, DownArrowIcon } from "@/component/Icon";
import { useTranslation } from "@/hook";
import { getStepText, IStep } from "../util";
import { Wrapper } from "./style";

type IProps = {
  step: IStep;
  index: number;
  isOpen: boolean;
  onOpen: () => void;
  children: ReactNode;
};

const StepItem = (props: IProps) => {
  const { step, index, isOpen, onOpen, children } = props;
  const { translate } = useTranslation();
  const { title, description } = getStepText(step);

  const listClass = [step.isDone ? "done" : "", isOpen ? "open" : ""];

  return (
    <Wrapper className={listClass.filter(Boolean).join(" ")}>
      <button
        type="button"
        className="header"
        onClick={onOpen}
        disabled={step.isDone}
        aria-expanded={isOpen}
      >
        <span className="marker">
          {step.isDone ? (
            <CheckIcon width={26} height={26} color="var(--color-success)" />
          ) : (
            index + 1
          )}
        </span>

        <span className="title">{translate(title)}</span>
        {step.isDone ? (
          <span className="done-label">{translate("welcome.done")}</span>
        ) : (
          <span className="arrow">
            <DownArrowIcon width={14} height={14} color="currentColor" />
          </span>
        )}
      </button>

      <div className="body">
        <div className="body-content">
          <p className="description">
            {translate(description)}
            {step.isChromeMissing
              ? ` ${translate("welcome.workflow.needChrome")}`
              : null}
          </p>
          {children}
        </div>
      </div>
    </Wrapper>
  );
};

export default StepItem;
