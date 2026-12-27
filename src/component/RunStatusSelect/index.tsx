import { CSSProperties, useMemo } from "react";
import { Select } from "antd";
import { CAMPAIGN_STATUS } from "@/electron/constant";
import { useTranslation } from "@/hook";
import { StatusLabelWrapper } from "./style";

type IProps = {
  value?: CAMPAIGN_STATUS;
  onChange: (value?: CAMPAIGN_STATUS) => void;
  style?: CSSProperties;
};

const LIST_STATUS_OPTION = [
  { value: CAMPAIGN_STATUS.RUNNING, dotType: "running", textKey: "running" },
  {
    value: CAMPAIGN_STATUS.WAITING,
    dotType: "neutral",
    textKey: "campaign.waiting",
  },
  {
    value: CAMPAIGN_STATUS.PASSED,
    dotType: "passed",
    textKey: "campaign.allPassed",
  },
  {
    value: CAMPAIGN_STATUS.SOME_FAILED,
    dotType: "some-failed",
    textKey: "campaign.someFailed",
  },
  {
    value: CAMPAIGN_STATUS.FAILED,
    dotType: "failed",
    textKey: "campaign.failed",
  },
  {
    value: CAMPAIGN_STATUS.STOPPED,
    dotType: "neutral",
    textKey: "campaign.stopped",
  },
  {
    value: CAMPAIGN_STATUS.NO_RUN,
    dotType: "empty",
    textKey: "campaign.noRun",
  },
];

// filter by the result of the last run, the dots match the ones of <RunResult>
const RunStatusSelect = (props: IProps) => {
  const { value, onChange, style } = props;
  const { translate } = useTranslation();

  const listStatus = useMemo(
    () =>
      LIST_STATUS_OPTION.map(({ value: status, dotType, textKey }) => ({
        value: status,
        label: (
          <StatusLabelWrapper>
            <span className={`dot ${dotType}`} />
            {translate(textKey)}
          </StatusLabelWrapper>
        ),
      })),
    [translate],
  );

  return (
    <Select
      className="custom-select"
      placeholder={translate("status")}
      allowClear
      size="large"
      options={listStatus}
      style={style}
      listHeight={320}
      value={value || null}
      onChange={(status) => onChange(status || undefined)}
    />
  );
};

export default RunStatusSelect;
