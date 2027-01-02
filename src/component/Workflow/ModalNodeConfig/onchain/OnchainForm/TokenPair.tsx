import { useState } from "react";
import { Form, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import { SwitchVerticalIcon } from "@/component/Icon";
import VariableInput from "./VariableInput";
import AmountField from "./AmountField";
import TitleSwitch from "./TitleSwitch";
import { TokenPairWrapper } from "./style";

type IProps = {
  form: FormInstance;
  tokenExample: string;
  nativeToken?: {
    inputTooltip: string;
    outputTooltip: string;
    address?: string;
  };
};

const INPUT_TOKEN = "inputTokenAddress";
const OUTPUT_TOKEN = "outputTokenAddress";
const INPUT_NATIVE = "isInputNativeToken";
const OUTPUT_NATIVE = "isOutputNativeToken";

const TokenPair = (props: IProps) => {
  const { form, tokenExample, nativeToken } = props;
  const { translate } = useTranslation();
  const isInputNative = Boolean(Form.useWatch(INPUT_NATIVE, form));
  const isOutputNative = Boolean(Form.useWatch(OUTPUT_NATIVE, form));
  const hasNativeAddress = Boolean(nativeToken?.address);
  const [totalSwitch, setTotalSwitch] = useState(0);

  const requiredRule = {
    required: true,
    message: translate("form.requiredField"),
  };

  const isDifferentFrom = (otherField: string) => ({
    validator: (_rule: any, value: string) => {
      if (!value || value !== form.getFieldValue(otherField)) {
        return Promise.resolve();
      }
      return Promise.reject(
        new Error(translate("workflow.inputOutputTokenMustDiffer")),
      );
    },
  });

  const onSwitchToken = () => {
    form.setFieldsValue({
      [INPUT_TOKEN]: form.getFieldValue(OUTPUT_TOKEN),
      [OUTPUT_TOKEN]: form.getFieldValue(INPUT_TOKEN),
    });
    if (nativeToken) {
      form.setFieldsValue({
        [INPUT_NATIVE]: form.getFieldValue(OUTPUT_NATIVE),
        [OUTPUT_NATIVE]: form.getFieldValue(INPUT_NATIVE),
      });
    }
    setTotalSwitch(totalSwitch + 1);
  };

  const clearNativeAddress = (tokenField: string) => {
    const address = form.getFieldValue(tokenField);
    if (nativeToken?.address && address === nativeToken.address) {
      form.setFieldValue(tokenField, undefined);
    }
  };

  const onChangeInputNative = (isChecked: boolean) => {
    clearNativeAddress(INPUT_TOKEN);
    if (!isChecked) {
      return;
    }
    clearNativeAddress(OUTPUT_TOKEN);
    form.setFieldValue(OUTPUT_NATIVE, false);
    if (nativeToken?.address) {
      form.setFieldValue(INPUT_TOKEN, nativeToken.address);
    }
  };

  const onChangeOutputNative = (isChecked: boolean) => {
    clearNativeAddress(OUTPUT_TOKEN);
    if (!isChecked) {
      return;
    }
    clearNativeAddress(INPUT_TOKEN);
    form.setFieldValue(INPUT_NATIVE, false);
    if (nativeToken?.address) {
      form.setFieldValue(OUTPUT_TOKEN, nativeToken.address);
    }
  };

  return (
    <TokenPairWrapper>
      <div className="token-box">
        <div className="token-title">
          {translate("workflow.youPay")}
          {nativeToken && (
            <TitleSwitch
              label={translate("workflow.nativeToken")}
              name={INPUT_NATIVE}
              tooltip={nativeToken.inputTooltip}
              onChange={onChangeInputNative}
            />
          )}
        </div>
        <AmountField
          form={form}
          ariaLabel={translate("workflow.inputTokenAmount")}
        />
        <Form.Item
          name={INPUT_TOKEN}
          label={translate("tokenAddress")}
          required={false}
          dependencies={[OUTPUT_TOKEN]}
          rules={[requiredRule, isDifferentFrom(OUTPUT_TOKEN)]}
        >
          <VariableInput
            form={form}
            fieldName={INPUT_TOKEN}
            placeholder={tokenExample}
            aria-label={translate("workflow.inputTokenAddress")}
            disabled={hasNativeAddress && isInputNative}
          />
        </Form.Item>
      </div>

      <div className="switch-row">
        <button
          type="button"
          className="switch-button"
          aria-label={translate("workflow.switchToken")}
          onClick={onSwitchToken}
        >
          <span
            className="switch-icon"
            style={{ rotate: `${totalSwitch * 180}deg` }}
          >
            <SwitchVerticalIcon />
          </span>
        </button>
      </div>

      <div className="token-box receive">
        <div className="token-title">
          {translate("workflow.youReceive")}
          {nativeToken && (
            <TitleSwitch
              label={translate("workflow.nativeToken")}
              name={OUTPUT_NATIVE}
              tooltip={nativeToken.outputTooltip}
              onChange={onChangeOutputNative}
            />
          )}
        </div>
        <Form.Item
          name={OUTPUT_TOKEN}
          dependencies={[INPUT_TOKEN]}
          rules={[requiredRule, isDifferentFrom(INPUT_TOKEN)]}
        >
          <VariableInput
            form={form}
            fieldName={OUTPUT_TOKEN}
            placeholder={translate("tokenAddress")}
            aria-label={translate("workflow.outputTokenAddress")}
            disabled={hasNativeAddress && isOutputNative}
          />
        </Form.Item>
      </div>
    </TokenPairWrapper>
  );
};

export default TokenPair;
