import { Form, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import { IAbiParameter } from "./contractAbi";
import ParameterName from "./ParameterName";
import VariableInput from "./VariableInput";
import { ParameterListWrapper } from "./style";

type IProps = {
  form: FormInstance;
  itemName: string;
  listInput: IAbiParameter[];
};

const InputParameterList = (props: IProps) => {
  const { form, itemName, listInput } = props;
  const { translate } = useTranslation();
  const listValue = Form.useWatch("listInput", { form, preserve: true });

  return (
    <ParameterListWrapper>
      {listInput.map((parameter, index) => (
        <label className="row" key={`${itemName}_${index}`}>
          <ParameterName
            parameter={parameter}
            emptyName={`${translate("workflow.parameter")} ${index + 1}`}
          />
          <span className="arrow">→</span>

          <Form.Item
            name={["listInput", index]}
            rules={[
              {
                required: parameter?.type !== "string",
                message: translate("form.requiredField"),
              },
            ]}
          >
            <VariableInput
              form={form}
              fieldName={["listInput", index]}
              placeholder={translate("workflow.enterParameter")}
              title={listValue?.[index] || ""}
            />
          </Form.Item>
        </label>
      ))}
    </ParameterListWrapper>
  );
};

export default InputParameterList;
