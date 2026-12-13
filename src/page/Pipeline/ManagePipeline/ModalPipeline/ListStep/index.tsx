import { Fragment } from "react";
import { IPipelineStep } from "@/electron/type";
import { IPipelineStepDraft } from "../index";
import { Wrapper, Connector } from "./style";
import StepEditor from "./StepEditor";

type IProps = {
  onChangeStep: (job: IPipelineStep, index: number) => void;
  onAddStep: (afterIndex?: number) => void;
  onRemoveStep: (index: number) => void;
  listStep: IPipelineStepDraft[];
};

const ListStep = (props: IProps) => {
  const { onChangeStep, onAddStep, onRemoveStep, listStep } = props;

  return (
    <Wrapper>
      {listStep.map((job, index) => (
        <Fragment key={job.draftId ?? job.id}>
          <StepEditor
            index={index}
            job={job}
            isLastStep={index === listStep.length - 1}
            onChangeStep={onChangeStep}
            onAddStep={onAddStep}
            onRemoveStep={onRemoveStep}
          />

          {index < listStep.length - 1 && <Connector />}
        </Fragment>
      ))}
    </Wrapper>
  );
};

export default ListStep;
