import { Form } from "antd";
import { IApproveRevokeEVMNodeConfig } from "@/electron/type";
import { CHAIN_TYPE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import FormLayout from "../OnchainForm/FormLayout";
import WalletFields from "../OnchainForm/WalletFields";
import VariableField from "../OnchainForm/VariableField";
import ResultVariableField from "../OnchainForm/ResultVariableField";
import { IProcessorProps, useOnchainForm } from "../OnchainForm/useOnchainForm";
import { RowPanel } from "../OnchainForm/style";
import { shortenAddress } from "../TransferToken/config";
import AllowanceBox from "./AllowanceBox";
import { ACTION } from "./config";

const ROW_ADVANCED = "advanced";

const ApproveRevokeEVM = (
  props: IProcessorProps<IApproveRevokeEVMNodeConfig>,
) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;
  const { translate } = useTranslation();

  let savedAction = ACTION.APPROVE;
  if (config?.isRevoke) {
    savedAction = ACTION.REVOKE;
  }

  const { form, layoutProps, walletProps, getRowProps } = useOnchainForm({
    config,
    isModalOpen,
    onCloseModal,
    chainType: CHAIN_TYPE.EVM,
    defaultVariable: "TX_HASH_APPROVE_OR_REVOKE_TOKEN_EVM",
    fieldValue: {
      action: savedAction,
      amount: config?.amount,
      isUnlimitedAmount: Boolean(config?.isUnlimitedAmount),
      tokenAddress: config?.tokenAddress,
      spenderAddress: config?.spenderAddress,
      gasPrice: config?.gasPrice || "",
    },
    rowField: { [ROW_ADVANCED]: ["variable"] },
    onSave: (baseConfig, values) => {
      const { action, ...approveValues } = values;
      onSaveNodeConfig({
        ...baseConfig,
        ...approveValues,
        isRevoke: action === ACTION.REVOKE,
      });
    },
  });

  const action = Form.useWatch("action", { form, preserve: true });
  const amount = Form.useWatch("amount", { form, preserve: true });
  const isUnlimited = Form.useWatch("isUnlimitedAmount", {
    form,
    preserve: true,
  });
  const spenderAddress = Form.useWatch("spenderAddress", {
    form,
    preserve: true,
  });
  const variable = Form.useWatch("variable", form);
  const isRevoke = action === ACTION.REVOKE;

  // Example: "Approve 100 → 0x1f98...f984" or "Revoke → 0x1f98...f984"
  const getSummary = () => {
    if (!spenderAddress) {
      return "";
    }
    const spender = shortenAddress(spenderAddress);
    if (isRevoke) {
      return `${translate("workflow.revoke")} → ${spender}`;
    }
    const limit = isUnlimited
      ? translate("workflow.unlimited").toLowerCase()
      : amount || "";
    return `${translate("workflow.approve")} ${limit} → ${spender}`;
  };

  const spenderField = (
    <VariableField
      form={form}
      name="spenderAddress"
      label={translate("workflow.spenderAddress")}
      placeholder={translate("workflow.walletOrContractAddressPlaceholder")}
      tooltip={translate("workflow.spenderAddressTooltip")}
      isRequired
      isFullWidth
    />
  );

  return (
    <FormLayout {...layoutProps} summary={getSummary()}>
      <AllowanceBox form={form} isRevoke={isRevoke} />
      <WalletFields {...walletProps} topField={spenderField} />
      <RowPanel>
        <SectionCard
          {...getRowProps(ROW_ADVANCED)}
          title={translate("workflow.advanced")}
          summary={variable || ""}
        >
          <ResultVariableField />
          <VariableField
            form={form}
            name="gasPrice"
            label={translate("workflow.gasPrice")}
            placeholder={translate("workflow.gasPricePlaceholder")}
          />
        </SectionCard>
      </RowPanel>
    </FormLayout>
  );
};

export default ApproveRevokeEVM;
