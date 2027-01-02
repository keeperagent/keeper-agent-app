import { ReactNode } from "react";
import { Form, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import SwitchRow from "@/component/SwitchRow";
import { FieldRow } from "@/component/ModalCampaign/style";
import ResultVariableField from "./ResultVariableField";
import VariableInput from "./VariableInput";

type IProps = {
  form: FormInstance;
  isOpen: boolean;
  setOpen: (payload: boolean) => void;
  feeField: ReactNode;
};

const AdvancedRow = (props: IProps) => {
  const { form, isOpen, setOpen, feeField } = props;
  const { translate } = useTranslation();
  const variable = Form.useWatch("variable", form);

  const requiredRule = {
    required: true,
    message: translate("form.requiredField"),
  };

  return (
    <SectionCard
      title={translate("workflow.advanced")}
      summary={variable || ""}
      isOpen={isOpen}
      setOpen={setOpen}
    >
      <ResultVariableField />

      <FieldRow $totalColumn={2}>
        {feeField}

        <Form.Item
          label={translate("workflow.totalTransaction")}
          name="numberOfTrasaction"
          required={false}
          rules={[requiredRule]}
          tooltip={translate("workflow.totalTransactionTooltip")}
        >
          <VariableInput
            form={form}
            fieldName="numberOfTrasaction"
            placeholder={translate("workflow.totalTransactionPlaceholder")}
          />
        </Form.Item>
      </FieldRow>

      <SwitchRow
        name="shouldWaitTransactionComfirmed"
        title={translate("workflow.waitConfirmed")}
        description={translate("workflow.waitConfirmedDescription")}
      />
    </SectionCard>
  );
};

export default AdvancedRow;
