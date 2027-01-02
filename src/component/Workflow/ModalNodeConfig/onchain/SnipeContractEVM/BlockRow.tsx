import { Form, FormInstance, InputNumber } from "antd";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import SwitchRow from "@/component/SwitchRow";
import { FieldRow } from "@/component/ModalCampaign/style";

type IProps = {
  form: FormInstance;
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
};

const BlockRow = (props: IProps) => {
  const { form, isOpen, setOpen } = props;
  const { translate } = useTranslation();
  const isLatestBlock = Form.useWatch("isStartFromCurrentBlock", form);
  const fromBlock = Form.useWatch("fromBlock", form);
  const toBlock = Form.useWatch("toBlock", form);

  const getSummary = () => {
    if (isLatestBlock) {
      return translate("workflow.startFromLastestBlock");
    }
    return `${fromBlock || "?"} → ${toBlock || translate("workflow.latest")}`;
  };

  const requiredRule = {
    required: true,
    message: translate("form.requiredField"),
  };

  return (
    <SectionCard
      title={translate("workflow.blockRange")}
      summary={getSummary()}
      isOpen={isOpen}
      setOpen={setOpen}
    >
      <SwitchRow
        name="isStartFromCurrentBlock"
        title={translate("workflow.startFromLastestBlock")}
        description={translate("workflow.startFromLastestBlockDescription")}
        hasFieldBelow={!isLatestBlock}
      />

      {!isLatestBlock && (
        <FieldRow $totalColumn={2}>
          <Form.Item
            label={translate("workflow.startBlock")}
            name="fromBlock"
            required={false}
            rules={[requiredRule]}
            tooltip={translate("workflow.startBlockTooltip")}
          >
            <InputNumber
              placeholder={translate("workflow.startBlockPlaceholder")}
              className="custom-input-number"
              size="large"
              style={{ width: "100%" }}
              min={1}
            />
          </Form.Item>

          <Form.Item
            label={translate("workflow.endBlock")}
            name="toBlock"
            required={false}
            rules={[requiredRule]}
            tooltip={translate("workflow.endBlockTooltip")}
          >
            <InputNumber
              placeholder={translate("workflow.endBlockPlaceholder")}
              className="custom-input-number"
              size="large"
              style={{ width: "100%" }}
              min={0}
            />
          </Form.Item>
        </FieldRow>
      )}

      <FieldRow $totalColumn={2}>
        <Form.Item
          label={translate("workflow.blockStep")}
          name="blockStep"
          required={false}
          rules={[requiredRule]}
          tooltip={translate("workflow.blockStepTooltip")}
        >
          <InputNumber
            placeholder={translate("workflow.blockStepPlaceholder")}
            className="custom-input-number"
            size="large"
            style={{ width: "100%" }}
            min={1}
          />
        </Form.Item>

        <Form.Item
          label={translate("workflow.confirmationBlock")}
          name="confirmationBlock"
          required={false}
          rules={[requiredRule]}
          tooltip={translate("workflow.confirmationBlockTooltip")}
        >
          <InputNumber
            placeholder={translate("workflow.confirmationBlockPlaceholder")}
            className="custom-input-number"
            size="large"
            style={{ width: "100%" }}
            min={0}
          />
        </Form.Item>
      </FieldRow>
    </SectionCard>
  );
};

export default BlockRow;
