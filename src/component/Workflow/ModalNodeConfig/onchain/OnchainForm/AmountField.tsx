import { Form, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import VariableInput from "./VariableInput";

type IProps = {
  form: FormInstance;
  ariaLabel: string;
};

const AmountField = (props: IProps) => {
  const { form, ariaLabel } = props;
  const { translate } = useTranslation();
  const amount = Form.useWatch("amount", form);
  const isVariable = String(amount || "").includes("{{");

  return (
    <Form.Item
      name="amount"
      rules={[{ required: true, message: translate("form.requiredField") }]}
      className={isVariable ? "amount variable" : "amount"}
    >
      <VariableInput
        form={form}
        fieldName="amount"
        placeholder="0.0"
        aria-label={ariaLabel}
      />
    </Form.Item>
  );
};

export default AmountField;
