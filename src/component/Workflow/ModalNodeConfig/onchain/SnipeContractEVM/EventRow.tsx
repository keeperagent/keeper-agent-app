import { Form, FormInstance, InputNumber, Select } from "antd";
import { CONTRACT_SNIPER_MODE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";

type IProps = {
  form: FormInstance;
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
};

const EventRow = (props: IProps) => {
  const { form, isOpen, setOpen } = props;
  const { translate } = useTranslation();
  const isLatestBlock = Form.useWatch("isStartFromCurrentBlock", form);
  const profileMode = Form.useWatch("profileMode", form);

  const listMode = [
    {
      label: translate("workflow.oneEventAllProfile"),
      value: CONTRACT_SNIPER_MODE.ONE_EVENT_ALL_PROFILE,
    },
    {
      label: translate("workflow.oneEventOneProfile"),
      value: CONTRACT_SNIPER_MODE.ONE_EVENT_ONE_PROFILE,
    },
  ];
  const selectedMode = listMode.find((mode) => mode.value === profileMode);

  return (
    <SectionCard
      title={translate("workflow.eventMode")}
      summary={selectedMode?.label || ""}
      isOpen={isOpen}
      setOpen={setOpen}
    >
      <Form.Item
        label={translate("workflow.whoGetsEvent")}
        name="profileMode"
        required={false}
        rules={[{ required: true, message: translate("form.requiredField") }]}
      >
        <Select size="large" className="custom-select" options={listMode} />
      </Form.Item>

      {isLatestBlock && (
        <Form.Item
          label={translate("workflow.maxEventAge")}
          name="maxEventAge"
          tooltip={translate("workflow.maxEventAgeTooltip")}
        >
          <InputNumber
            placeholder={translate("workflow.maxEventAgePlaceholder")}
            className="custom-input-number"
            size="large"
            style={{ width: "100%" }}
            min={1}
          />
        </Form.Item>
      )}
    </SectionCard>
  );
};

export default EventRow;
