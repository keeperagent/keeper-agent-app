import { Form } from "antd";
import _ from "lodash";
import { IClaimCreatorFeePumpfunNodeConfig } from "@/electron/type";
import { CHAIN_TYPE } from "@/electron/constant";
import SectionCard from "@/component/SectionCard";
import { useTranslation } from "@/hook";
import FormLayout from "../OnchainForm/FormLayout";
import WalletFields from "../OnchainForm/WalletFields";
import VariableField from "../OnchainForm/VariableField";
import ResultVariableField from "../OnchainForm/ResultVariableField";
import { RowPanel } from "../OnchainForm/style";
import { IProcessorProps, useOnchainForm } from "../OnchainForm/useOnchainForm";
import PriorityFeeRow from "../LaunchTokenPumpfun/PriorityFeeRow";

const ROW = {
  PRIORITY_FEE: "priorityFee",
  ADVANCED: "advanced",
};

const ClaimCreatorFeePumpfun = (
  props: IProcessorProps<IClaimCreatorFeePumpfunNodeConfig>,
) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;
  const { translate } = useTranslation();

  const { form, layoutProps, walletProps, getRowProps } = useOnchainForm({
    config,
    isModalOpen,
    onCloseModal,
    chainType: CHAIN_TYPE.SOLANA,
    fieldValue: {
      minClaimAmountSol: config?.minClaimAmountSol || "0.001",
      variableTxHash: config?.variableTxHash || "TX_HASH_CLAIM_CREATOR_FEE",
      variableAmount: config?.variableAmount || "CLAIMED_CREATOR_FEE_SOL",
      unitLimit: config?.unitLimit || "200000",
      unitPrice: config?.unitPrice || "100000",
    },
    rowField: { [ROW.ADVANCED]: ["variableTxHash", "variableAmount"] },
    onSave: (baseConfig, values) => {
      onSaveNodeConfig({ ..._.omit(baseConfig, "variable"), ...values });
    },
  });

  const minClaimAmount = Form.useWatch("minClaimAmountSol", {
    form,
    preserve: true,
  });
  const variableAmount = Form.useWatch("variableAmount", form);

  let summary = "";
  if (Number(minClaimAmount) > 0) {
    summary = `${translate("workflow.minClaimAmountSol")}: ${minClaimAmount}`;
  }

  return (
    <FormLayout
      {...layoutProps}
      summary={summary}
      focusField="minClaimAmountSol"
    >
      <WalletFields
        {...walletProps}
        topField={
          <VariableField
            form={form}
            name="minClaimAmountSol"
            label={translate("workflow.minClaimAmountSol")}
            placeholder={translate("workflow.minClaimAmountPlaceholder")}
            tooltip={translate("workflow.minClaimAmountTooltip")}
            isFullWidth
          />
        }
      />
      <RowPanel>
        <PriorityFeeRow {...getRowProps(ROW.PRIORITY_FEE)} />
        <SectionCard
          {...getRowProps(ROW.ADVANCED)}
          title={translate("workflow.advanced")}
          summary={variableAmount || ""}
        >
          <ResultVariableField
            name="variableTxHash"
            label={translate("workflow.variableToSaveTransactionHash")}
          />
          <ResultVariableField
            name="variableAmount"
            label={translate("workflow.variableToSaveClaimedAmount")}
          />
        </SectionCard>
      </RowPanel>
    </FormLayout>
  );
};

export default ClaimCreatorFeePumpfun;
