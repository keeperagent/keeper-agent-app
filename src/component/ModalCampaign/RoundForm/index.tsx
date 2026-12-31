import { Form, InputNumber } from "antd";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import { FieldRow } from "../style";
import { getRoundText } from "../util";

type IProps = {
  isOpen?: boolean;
  setOpen?: (payload: boolean) => void;
  hasSleepField?: boolean;
};

const RoundForm = (props: IProps) => {
  const { isOpen, setOpen, hasSleepField = true } = props;
  const { translate } = useTranslation();
  const numberOfThread = Form.useWatch("numberOfThread") || 0;
  const numberOfRound = Form.useWatch("numberOfRound") || 0;
  const sleepBetweenRound = Form.useWatch("sleepBetweenRound") || 0;

  // Example: "5 threads · 3 rounds · sleep 10s"
  const getSummary = () => {
    const roundText = getRoundText(numberOfThread, numberOfRound, translate);
    if (sleepBetweenRound > 0) {
      return `${roundText} · ${translate("campaign.sleepUnit")} ${sleepBetweenRound}s`;
    }
    return roundText;
  };

  return (
    <SectionCard
      title={translate("campaign.threadAndRound")}
      description={translate("campaign.threadAndRoundDescription")}
      summary={getSummary()}
      isOpen={isOpen}
      setOpen={setOpen}
    >
      <FieldRow $totalColumn={hasSleepField ? 3 : 2}>
        <Form.Item
          label={`${translate("campaign.threads")}:`}
          name="numberOfThread"
          extra={translate("campaign.threadHelp")}
          // it has a default value, so no red star
          required={false}
          rules={[
            {
              required: true,
              message: translate("form.requiredField"),
            },
          ]}
        >
          <InputNumber
            placeholder={translate("campaign.numberOfThreadPlaceholder")}
            className="custom-input"
            size="large"
            style={{ width: "100%" }}
            min={1}
          />
        </Form.Item>

        <Form.Item
          label={`${translate("campaign.rounds")}:`}
          name="numberOfRound"
          extra={translate("campaign.roundHelp")}
          required={false}
          rules={[
            {
              required: true,
              message: translate("form.requiredField"),
            },
          ]}
        >
          <InputNumber
            placeholder={translate("workflow.egNumberOfLoop")}
            className="custom-input"
            size="large"
            style={{ width: "100%" }}
            min={1}
          />
        </Form.Item>

        {hasSleepField && (
          <Form.Item
            label={`${translate("campaign.sleep")}:`}
            name="sleepBetweenRound"
            extra={translate("campaign.sleepHelp")}
            required={false}
            rules={[
              {
                required: true,
                message: translate("form.requiredField"),
              },
            ]}
          >
            <InputNumber
              placeholder={translate("workflow.egSleepBetweenRound")}
              className="custom-input"
              size="large"
              style={{ width: "100%" }}
              min={0}
            />
          </Form.Item>
        )}
      </FieldRow>
    </SectionCard>
  );
};

export default RoundForm;
