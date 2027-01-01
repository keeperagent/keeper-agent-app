import { Form, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import VariableInput from "./VariableInput";

type IProps = {
  form: FormInstance;
};

const PoolField = (props: IProps) => {
  const { form } = props;
  const { translate } = useTranslation();

  return (
    <Form.Item
      label={translate("workflow.poolAddress")}
      name="poolAddress"
      className="full-width"
      required={false}
      rules={[{ required: true, message: translate("form.requiredField") }]}
    >
      <VariableInput
        form={form}
        fieldName="poolAddress"
        placeholder={translate("workflow.poolAddressPlaceholder")}
      />
    </Form.Item>
  );
};

export default PoolField;
