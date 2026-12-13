import { Fragment } from "react";
import { IPipelineStep } from "@/electron/type";
import { Wrapper, Connector } from "./style";
import StepEditor from "./StepEditor";

type IProps = {
  onChangeStep: (job: IPipelineStep, index: number) => void;
  onAddStep: (afterIndex?: number) => void;
  onRemoveStep: (index: number) => void;
  listStep: IPipelineStep[];
};

const ListStep = (props: IProps) => {
  const { onChangeStep, onAddStep, onRemoveStep, listStep } = props;

  return (
    <Wrapper>
      {listStep.map((job, index) => (
        <Fragment key={`${job?.id}-${index}`}>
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
