import { Select } from "antd";
import { useTranslation } from "@/hook";
import { PipelineOnStepFailure } from "@/electron/type";
import { Wrapper } from "./style";

type IProps = {
  value?: PipelineOnStepFailure;
  onChange: (value: PipelineOnStepFailure) => void;
};

const OnStepFailureSelect = ({ value, onChange }: IProps) => {
  const { translate } = useTranslation();

  const listOption = [
    {
      value: PipelineOnStepFailure.STOP,
      label: translate("pipeline.stopPipeline"),
    },
    {
      value: PipelineOnStepFailure.CONTINUE,
      label: translate("pipeline.continueToNextStep"),
    },
  ];

  return (
    <Wrapper>
      <span className="label">{`${translate("pipeline.onStepFailure")}:`}</span>
      <Select
        className="custom-select"
        size="large"
        value={value || PipelineOnStepFailure.STOP}
        options={listOption}
        onChange={onChange}
      />
    </Wrapper>
  );
};

export default OnStepFailureSelect;
