import { Select } from "antd";
import { useTranslation } from "@/hook";
import { StepConditionType } from "@/electron/type";
import { Wrapper } from "./style";

type IProps = {
  value?: StepConditionType;
  onChange: (value: StepConditionType) => void;
};

const StepConditionSelect = ({ value, onChange }: IProps) => {
  const { translate } = useTranslation();

  const listOption = [
    {
      value: StepConditionType.NONE,
      label: translate("schedule.conditionNone"),
    },
    {
      value: StepConditionType.SKIP_IF_PREV_FAILED,
      label: translate("schedule.conditionSkipIfPrevFailed"),
    },
  ];

  if (value === StepConditionType.LLM) {
    listOption.push({
      value: StepConditionType.LLM,
      label: translate("schedule.conditionLlm"),
    });
  }

  return (
    <Wrapper>
      <span className="label">{`${translate("schedule.condition")}:`}</span>
      <Select
        className="custom-select"
        size="large"
        value={value || StepConditionType.NONE}
        options={listOption}
        onChange={onChange}
        disabled={value === StepConditionType.LLM}
      />
    </Wrapper>
  );
};

export default StepConditionSelect;
