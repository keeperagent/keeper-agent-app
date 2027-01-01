import { FormEvent } from "react";
import { Form, Input } from "antd";
import { useTranslation } from "@/hook";

type IProps = {
  name?: string;
  label?: string;
};

export const formatVariableInput = (event: FormEvent<HTMLInputElement>) => {
  const input = event.currentTarget;
  input.value = input.value.toUpperCase().replaceAll(" ", "");
};

const ResultVariableField = (props: IProps) => {
  const { name = "variable", label } = props;
  const { translate } = useTranslation();

  return (
    <Form.Item
      label={label || translate("workflow.variableToSaveResult")}
      name={name}
      required={false}
      rules={[{ required: true, message: translate("form.requiredField") }]}
    >
      <Input
        placeholder={translate("workflow.variableToSaveResultPlaceholder")}
        className="custom-input"
        size="large"
        onInput={formatVariableInput}
      />
    </Form.Item>
  );
};

export default ResultVariableField;
