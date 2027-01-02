import { useEffect, useState } from "react";
import { Form } from "antd";
import { IExecuteTransactionNodeConfig } from "@/electron/type";
import { CHAIN_TYPE, EVM_TRANSACTION_TYPE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import SwitchRow from "@/component/SwitchRow";
import FormLayout from "../OnchainForm/FormLayout";
import ChainTypeField from "../OnchainForm/ChainTypeField";
import EndpointField from "../OnchainForm/EndpointField";
import VariableField from "../OnchainForm/VariableField";
import GasFields from "../OnchainForm/GasFields";
import ResultVariableField from "../OnchainForm/ResultVariableField";
import { IProcessorProps, useOnchainForm } from "../OnchainForm/useOnchainForm";
import { RowPanel, WalletWrapper } from "../OnchainForm/style";
import { shortenAddress } from "../TransferToken/config";

const ROW_ADVANCED = "advanced";
const LIST_CHAIN_TYPE = [CHAIN_TYPE.EVM, CHAIN_TYPE.SOLANA];

const ExecuteTransaction = (
  props: IProcessorProps<IExecuteTransactionNodeConfig>,
) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;
  const { translate } = useTranslation();
  const configChainType = config?.chainType || CHAIN_TYPE.EVM;
  const [chainType, setChainType] = useState(configChainType);
  const isEvm = chainType === CHAIN_TYPE.EVM;

  useEffect(() => {
    setChainType(configChainType);
  }, [isModalOpen, config]);

  const { form, layoutProps, endpointProps, getRowProps } = useOnchainForm({
    config,
    isModalOpen,
    onCloseModal,
    chainType,
    defaultVariable: "TX_HASH_EXECUTE_TRANSACTION",
    fieldValue: {
      chainType: configChainType,
      transactionData: config?.transactionData || "",
      toAddress: config?.toAddress || "",
      transactionValue: config?.transactionValue || "0",
      gasLimit: config?.gasLimit?.toString() || "",
      gasPrice: config?.gasPrice?.toString() || "",
      shouldWaitTransactionComfirmed:
        config?.shouldWaitTransactionComfirmed !== false,
    },
    rowField: { [ROW_ADVANCED]: ["variable"] },
    onSave: (baseConfig, values) => {
      onSaveNodeConfig({
        ...baseConfig,
        ...values,
        transactionType: EVM_TRANSACTION_TYPE.LEGACY,
      });
    },
  });

  const toAddress = Form.useWatch("toAddress", { form, preserve: true });
  const variable = Form.useWatch("variable", form);

  const onChangeChainType = (newChainType: CHAIN_TYPE) => {
    setChainType(newChainType);
    form.setFieldValue("nodeEndpointGroupId", undefined);
  };

  const getSummary = () => {
    if (!isEvm || !toAddress) {
      return "";
    }
    return `→ ${shortenAddress(toAddress)}`;
  };

  return (
    <FormLayout
      {...layoutProps}
      summary={getSummary()}
      focusField="transactionData"
    >
      <WalletWrapper>
        <ChainTypeField
          listChainType={LIST_CHAIN_TYPE}
          onChange={onChangeChainType}
        />
        <EndpointField {...endpointProps} />

        <VariableField
          form={form}
          name="transactionData"
          label={translate("workflow.transactionData")}
          placeholder={translate(
            isEvm
              ? "workflow.enterTransactionData"
              : "workflow.transactionDataSolanaPlaceholder",
          )}
          isRequired
          isFullWidth
        />
        {isEvm && (
          <VariableField
            form={form}
            name="toAddress"
            label={translate("workflow.toAddress")}
            placeholder={translate("workflow.toAddressPlaceholder")}
            tooltip={translate("workflow.toAddressTooltip")}
            isFullWidth
          />
        )}
        {isEvm && (
          <VariableField
            form={form}
            name="transactionValue"
            label={translate("workflow.transactionValue")}
            placeholder={translate("workflow.transactionValuePlaceholder")}
            tooltip={translate("workflow.transactionValueTooltip")}
            isRequired
          />
        )}
        <VariableField
          form={form}
          name="privateKey"
          label={translate("wallet.privateKey")}
          placeholder={translate("workflow.privateKeyPlaceholder")}
          isRequired
          isFullWidth={!isEvm}
        />
      </WalletWrapper>

      <RowPanel>
        <SectionCard
          {...getRowProps(ROW_ADVANCED)}
          title={translate("workflow.advanced")}
          summary={variable || ""}
        >
          <ResultVariableField />
          {isEvm && <GasFields form={form} />}
          <SwitchRow
            name="shouldWaitTransactionComfirmed"
            title={translate("workflow.waitConfirmed")}
            description={translate("workflow.waitConfirmedDescription")}
          />
        </SectionCard>
      </RowPanel>
    </FormLayout>
  );
};

export default ExecuteTransaction;
