import { Tooltip } from "antd";
import { useTranslation } from "@/hook";
import { PlusIcon } from "@/component/Icon";
import { IPipelineStep } from "@/electron/type";
import { Wrapper } from "./style";
import StepEditor from "./StepEditor";

type IProps = {
  onChangeStep: (job: IPipelineStep, index: number) => void;
  onAddStep: () => void;
  onRemoveStep: (index: number) => void;
  listStep: IPipelineStep[];
};

const ListStep = (props: IProps) => {
  const { onChangeStep, onAddStep, onRemoveStep, listStep } = props;
  const { translate } = useTranslation();

  return (
    <Wrapper>
      {listStep.map((job, index) => (
        <StepEditor
          key={`${job?.id}-${index}`}
          index={index}
          job={job}
          isLastStep={index === listStep.length - 1}
          onChangeStep={onChangeStep}
          onRemoveStep={onRemoveStep}
        />
      ))}

      <div className="add">
        <Tooltip title={translate("add")}>
          <div className="icon" onClick={onAddStep}>
            <PlusIcon />
          </div>
        </Tooltip>
      </div>
    </Wrapper>
  );
};

export default ListStep;
