import { CSSProperties, useMemo } from "react";
import { Select } from "antd";
import { CAMPAIGN_STATUS } from "@/electron/constant";
import { useTranslation } from "@/hook";
import { StatusLabelWrapper } from "./style";

type IProps = {
  value?: CAMPAIGN_STATUS;
  onChange: (value?: CAMPAIGN_STATUS) => void;
  style?: CSSProperties;
  listHidden?: CAMPAIGN_STATUS[]; // e.g. a pipeline run has no profile count, so it is never SOME_FAILED
  passedText?: string; // the word the "Last run" column uses, "Passed" by default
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

const RunStatusSelect = (props: IProps) => {
  const { value, onChange, style, listHidden, passedText } = props;
  const { translate } = useTranslation();

  const listStatus = useMemo(
    () =>
      LIST_STATUS_OPTION.filter(
        ({ value: status }) => !listHidden?.includes(status),
      ).map(({ value: status, dotType, textKey }) => ({
        value: status,
        label: (
          <StatusLabelWrapper>
            <span className={`dot ${dotType}`} />
            {status === CAMPAIGN_STATUS.PASSED && passedText
              ? passedText
              : translate(textKey)}
          </StatusLabelWrapper>
        ),
      })),
    [translate, listHidden, passedText],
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
