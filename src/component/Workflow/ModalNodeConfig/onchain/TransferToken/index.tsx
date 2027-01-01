import { useEffect, useState } from "react";
import { Form } from "antd";
import { ITransferTokenNodeConfig } from "@/electron/type";
import { CHAIN_TYPE, TOKEN_TYPE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import FormLayout from "../OnchainForm/FormLayout";
import WalletFields from "../OnchainForm/WalletFields";
import ChainTypeField from "../OnchainForm/ChainTypeField";
import ResultVariableField from "../OnchainForm/ResultVariableField";
import VariableInput from "../OnchainForm/VariableInput";
import { IProcessorProps, useOnchainForm } from "../OnchainForm/useOnchainForm";
import { RowPanel } from "../OnchainForm/style";
import SendBox from "./SendBox";
import { getChain, shortenAddress } from "./config";

const ROW_ADVANCED = "advanced";

const TransferToken = (props: IProcessorProps<ITransferTokenNodeConfig>) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;
  const { translate } = useTranslation();
  const configChainType = config?.chainType || CHAIN_TYPE.EVM;
  const [chainType, setChainType] = useState(configChainType);
  const chain = getChain(chainType);

  useEffect(() => {
    setChainType(configChainType);
  }, [isModalOpen, config]);

  const { form, layoutProps, walletProps, getRowProps } = useOnchainForm({
    config,
    isModalOpen,
    onCloseModal,
    chainType,
    defaultVariable: "TX_HASH_TRANSFER_TOKEN",
    fieldValue: {
      chainType: configChainType,
      isNativeToken: config?.tokenType !== getChain(configChainType).tokenType,
      tokenAddress: config?.tokenAddress,
      amount: config?.amount,
      toAddress: config?.toAddress,
      gasPrice: config?.gasPrice,
    },
    rowField: { [ROW_ADVANCED]: ["variable"] },
    onSave: (baseConfig, values) => {
      const { isNativeToken, ...transferValues } = values;
      let tokenType = chain.tokenType;
      if (isNativeToken) {
        tokenType = TOKEN_TYPE.NATIVE_TOKEN;
      }
      onSaveNodeConfig({ ...baseConfig, ...transferValues, tokenType });
    },
  });

  const amount = Form.useWatch("amount", { form, preserve: true });
  const toAddress = Form.useWatch("toAddress", { form, preserve: true });
  const variable = Form.useWatch("variable", form);

  const onChangeChainType = (newChainType: CHAIN_TYPE) => {
    setChainType(newChainType);
    form.setFieldsValue({
      isNativeToken: true,
      nodeEndpointGroupId: undefined,
    });
  };

  const getSummary = () => {
    if (!amount || !toAddress) {
      return amount || "";
    }
    return `${amount} → ${shortenAddress(toAddress)}`;
  };

  const recipientField = (
    <Form.Item
      label={translate("workflow.receipientAddress")}
      name="toAddress"
      className="full-width"
      required={false}
      rules={[{ required: true, message: translate("form.requiredField") }]}
    >
      <VariableInput
        form={form}
        fieldName="toAddress"
        placeholder={translate("workflow.walletAddressPlaceholder")}
      />
    </Form.Item>
  );

  return (
    <FormLayout {...layoutProps} summary={getSummary()}>
      <SendBox form={form} tokenExample={translate(chain.tokenExample)} />
      <WalletFields
        {...walletProps}
        topField={recipientField}
        chainField={<ChainTypeField onChange={onChangeChainType} />}
      />
      <RowPanel>
        <SectionCard
          {...getRowProps(ROW_ADVANCED)}
          title={translate("workflow.advanced")}
          summary={variable || ""}
        >
          <ResultVariableField />
          <Form.Item
            name="gasPrice"
            label={translate(chain.feeLabel)}
            tooltip={chain.feeTooltip && translate(chain.feeTooltip)}
          >
            <VariableInput
              form={form}
              fieldName="gasPrice"
              placeholder={translate(chain.feePlaceholder)}
            />
          </Form.Item>
        </SectionCard>
      </RowPanel>
    </FormLayout>
  );
};

export default TransferToken;
