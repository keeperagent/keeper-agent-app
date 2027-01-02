import { Form, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import VariableInput from "./VariableInput";

type IProps = {
  form: FormInstance;
  name: string;
  label: string;
  placeholder?: string;
  tooltip?: string;
  isRequired?: boolean;
  isFullWidth?: boolean;
};

const VariableField = (props: IProps) => {
  const { form, name, label, placeholder, tooltip } = props;
  const { isRequired, isFullWidth } = props;
  const { translate } = useTranslation();

  return (
    <Form.Item
      label={label}
      name={name}
      tooltip={tooltip}
      className={isFullWidth ? "full-width" : ""}
      required={false}
      rules={[
        {
          required: Boolean(isRequired),
          message: translate("form.requiredField"),
        },
      ]}
    >
      <VariableInput form={form} fieldName={name} placeholder={placeholder} />
    </Form.Item>
  );
};

export default VariableField;
