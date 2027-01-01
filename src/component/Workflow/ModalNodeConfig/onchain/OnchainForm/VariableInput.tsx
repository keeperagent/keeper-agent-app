import { FormInstance, Input, InputProps } from "antd";
import WorkflowVariable from "@/component/Workflow/WorkflowVariable";

type IProps = Omit<InputProps, "form"> & {
  form: FormInstance;
  fieldName: string | (string | number)[];
};

const VariableInput = (props: IProps) => {
  const { form, fieldName, ...inputProps } = props;

  const suffix = props.disabled ? (
    <span />
  ) : (
    <WorkflowVariable form={form} fieldName={fieldName} hideText />
  );

  return (
    <Input
      className="custom-input"
      size="large"
      {...inputProps}
      suffix={suffix}
    />
  );
};

export default VariableInput;
