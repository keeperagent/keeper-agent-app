import { Form, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import AmountField from "../OnchainForm/AmountField";
import TitleSwitch from "../OnchainForm/TitleSwitch";
import VariableInput from "../OnchainForm/VariableInput";
import { TokenPairWrapper } from "../OnchainForm/style";

type IProps = {
  form: FormInstance;
  // an address of this chain, example: "e.g. EPjFWdd5..."
  tokenExample: string;
};

const SendBox = (props: IProps) => {
  const { form, tokenExample } = props;
  const { translate } = useTranslation();
  const isTokenAddressOpen = Form.useWatch("isNativeToken", form) === false;

  return (
    <TokenPairWrapper>
      <div className="token-box">
        <div className="token-title">
          {translate("workflow.youSend")}
          <TitleSwitch
            label={translate("workflow.nativeToken")}
            name="isNativeToken"
            tooltip={translate("workflow.sendNativeTokenTooltip")}
          />
        </div>

        <AmountField
          form={form}
          ariaLabel={translate("workflow.transferAmount")}
        />

        {isTokenAddressOpen && (
          <Form.Item
            name="tokenAddress"
            label={translate("tokenAddress")}
            required={false}
            rules={[
              { required: true, message: translate("form.requiredField") },
            ]}
          >
            <VariableInput
              form={form}
              fieldName="tokenAddress"
              placeholder={tokenExample}
            />
          </Form.Item>
        )}
      </div>
    </TokenPairWrapper>
  );
};

export default SendBox;
