import { Select } from "antd";
import { useTranslation } from "@/hook";
import { JobConditionType } from "@/electron/type";
import { Wrapper } from "./style";

type IProps = {
  value?: JobConditionType;
  onChange: (value: JobConditionType) => void;
};

const JobConditionSelect = ({ value, onChange }: IProps) => {
  const { translate } = useTranslation();

  const listOption = [
    {
      value: JobConditionType.NONE,
      label: translate("schedule.conditionNone"),
    },
    {
      value: JobConditionType.SKIP_IF_PREV_FAILED,
      label: translate("schedule.conditionSkipIfPrevFailed"),
    },
  ];
  // AI conditions can only be set by the agent — show them, but do not offer them
  if (value === JobConditionType.LLM) {
    listOption.push({
      value: JobConditionType.LLM,
      label: translate("schedule.conditionLlm"),
    });
  }

  return (
    <Wrapper>
      <span className="label">{`${translate("schedule.condition")}:`}</span>
      <Select
        className="custom-select"
        size="large"
        value={value || JobConditionType.NONE}
        options={listOption}
        onChange={onChange}
        disabled={value === JobConditionType.LLM}
      />
    </Wrapper>
  );
};

export default JobConditionSelect;
