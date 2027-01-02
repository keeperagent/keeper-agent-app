import { ReactNode } from "react";
import { Form, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import VariableInput from "./VariableInput";
import EndpointField, { IEndpointProps } from "./EndpointField";
import { WalletWrapper } from "./style";

type IProps = IEndpointProps & {
  form: FormInstance;
  // above all, for example the pool address
  topField?: ReactNode;
  // only EVM has many chains. Next to the endpoint: both must be of one chain
  chainField?: ReactNode;
};

const WalletFields = (props: IProps) => {
  const { form, topField, chainField, ...endpointProps } = props;
  const { translate } = useTranslation();

  const requiredRule = {
    required: true,
    message: translate("form.requiredField"),
  };

  const privateKeyField = (
    <Form.Item
      label={translate("wallet.privateKey")}
      name="privateKey"
      className={chainField ? "full-width" : ""}
      required={false}
      rules={[requiredRule]}
    >
      <VariableInput
        form={form}
        fieldName="privateKey"
        placeholder={translate("workflow.privateKeyPlaceholder")}
      />
    </Form.Item>
  );

  return (
    <WalletWrapper>
      {topField}
      {chainField || privateKeyField}

      <EndpointField {...endpointProps} />

      {chainField && privateKeyField}
    </WalletWrapper>
  );
};

export default WalletFields;
