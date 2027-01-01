import { Form } from "antd";
import { IEVMWriteContractNodeConfig } from "@/electron/type";
import { CHAIN_TYPE, EVM_TRANSACTION_TYPE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import SwitchRow from "@/component/SwitchRow";
import FormLayout from "../OnchainForm/FormLayout";
import WalletFields from "../OnchainForm/WalletFields";
import ContractFields from "../OnchainForm/ContractFields";
import GasFields from "../OnchainForm/GasFields";
import ResultVariableField from "../OnchainForm/ResultVariableField";
import { ABI_ITEM, cleanListInput } from "../OnchainForm/contractAbi";
import { IProcessorProps, useOnchainForm } from "../OnchainForm/useOnchainForm";
import { RowPanel } from "../OnchainForm/style";

const ROW_ADVANCED = "advanced";

const WriteToContractEVM = (
  props: IProcessorProps<IEVMWriteContractNodeConfig>,
) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;
  const { translate } = useTranslation();
  const transactionConfig = config?.transactionConfig;

  const { form, layoutProps, walletProps, getRowProps } = useOnchainForm({
    config,
    isModalOpen,
    onCloseModal,
    chainType: CHAIN_TYPE.EVM,
    defaultVariable: "TX_HASH_WRITE_TO_CONTRACT_EVM",
    fieldValue: {
      contractAddress: config?.contractAddress,
      contractAbi: config?.contractAbi,
      method: config?.method,
      listInput: config?.listInput || [],
      nativeTokenAmount: transactionConfig?.nativeTokenAmount || "0",
      gasLimit: transactionConfig?.gasLimit || "",
      gasPrice: transactionConfig?.gasPrice?.toString() || "",
      shouldWaitTransactionComfirmed:
        transactionConfig?.shouldWaitTransactionComfirmed !== false,
    },
    rowField: { [ROW_ADVANCED]: ["variable"] },
    onSave: (baseConfig, values) => {
      const { gasLimit, gasPrice, nativeTokenAmount } = values;
      onSaveNodeConfig({
        ...baseConfig,
        contractAddress: values.contractAddress,
        contractAbi: values.contractAbi,
        method: values.method,
        listInput: cleanListInput(values.listInput),
        transactionConfig: {
          gasLimit,
          isUseCustomGasLimit: gasLimit !== "0" && gasLimit !== "",
          transactionType: EVM_TRANSACTION_TYPE.LEGACY,
          gasPrice,
          isUseCustomGasPrice: gasPrice !== "0" && gasPrice !== "",
          shouldWaitTransactionComfirmed: values.shouldWaitTransactionComfirmed,
          nativeTokenAmount,
        },
      });
    },
  });

  const method = Form.useWatch("method", { form, preserve: true });
  const variable = Form.useWatch("variable", form);

  return (
    <FormLayout
      {...layoutProps}
      summary={method || ""}
      focusField="contractAddress"
    >
      <ContractFields form={form} itemType={ABI_ITEM.WRITE} />
      <WalletFields {...walletProps} />
      <RowPanel>
        <SectionCard
          {...getRowProps(ROW_ADVANCED)}
          title={translate("workflow.advanced")}
          summary={variable || ""}
        >
          <ResultVariableField />
          <GasFields form={form} />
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

export default WriteToContractEVM;
