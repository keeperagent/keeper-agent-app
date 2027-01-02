import { Form } from "antd";
import _ from "lodash";
import { ILaunchTokenPumpfunNodeConfig } from "@/electron/type";
import { CHAIN_TYPE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import FormLayout from "../OnchainForm/FormLayout";
import WalletFields from "../OnchainForm/WalletFields";
import ResultVariableField from "../OnchainForm/ResultVariableField";
import { IProcessorProps, useOnchainForm } from "../OnchainForm/useOnchainForm";
import { RowPanel } from "../OnchainForm/style";
import TokenInfo from "./TokenInfo";
import SocialRow from "./SocialRow";
import TokenOptionRow from "./TokenOptionRow";
import PriorityFeeRow from "./PriorityFeeRow";

const ROW = {
  SOCIAL: "social",
  TOKEN_OPTION: "tokenOption",
  PRIORITY_FEE: "priorityFee",
  ADVANCED: "advanced",
};

const LaunchTokenPumpfun = (
  props: IProcessorProps<ILaunchTokenPumpfunNodeConfig>,
) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;
  const { translate } = useTranslation();

  const { form, layoutProps, walletProps, getRowProps } = useOnchainForm({
    config,
    isModalOpen,
    onCloseModal,
    chainType: CHAIN_TYPE.SOLANA,
    fieldValue: {
      variableTxHash: config?.variableTxHash || "TX_HASH_LAUNCH_TOKEN_PUMPFUN",
      variableTokenAddress:
        config?.variableTokenAddress || "TOKEN_ADDRESS_PUMPFUN",
      tokenName: config?.tokenName,
      symbol: config?.symbol,
      description: config?.description,
      imageUrl: config?.imageUrl,
      twitter: config?.twitter,
      telegram: config?.telegram,
      website: config?.website,
      buyAmountSol: config?.buyAmountSol || "0",
      enableCashback: config?.enableCashback || false,
      unitLimit: config?.unitLimit || "300000",
      unitPrice: config?.unitPrice || "100000",
      vanityAddressPrivateKey: config?.vanityAddressPrivateKey,
    },
    rowField: { [ROW.ADVANCED]: ["variableTxHash", "variableTokenAddress"] },
    onSave: (baseConfig, values) => {
      onSaveNodeConfig({ ..._.omit(baseConfig, "variable"), ...values });
    },
  });

  const symbol = Form.useWatch("symbol", { form, preserve: true });
  const buyAmount = Form.useWatch("buyAmountSol", { form, preserve: true });
  const variableTxHash = Form.useWatch("variableTxHash", form);

  const getSummary = () => {
    if (!symbol || !buyAmount || Number(buyAmount) === 0) {
      return symbol || "";
    }
    return `${symbol} · ${translate("workflow.buy")} ${buyAmount} SOL`;
  };

  return (
    <FormLayout {...layoutProps} summary={getSummary()} focusField="tokenName">
      <TokenInfo form={form} />
      <WalletFields {...walletProps} />
      <RowPanel>
        <SocialRow {...getRowProps(ROW.SOCIAL)} />
        <TokenOptionRow {...getRowProps(ROW.TOKEN_OPTION)} />
        <PriorityFeeRow {...getRowProps(ROW.PRIORITY_FEE)} />
        <SectionCard
          {...getRowProps(ROW.ADVANCED)}
          title={translate("workflow.advanced")}
          summary={variableTxHash || ""}
        >
          <ResultVariableField
            name="variableTxHash"
            label={translate("workflow.variableToSaveTransactionHash")}
          />
          <ResultVariableField
            name="variableTokenAddress"
            label={translate("workflow.variableToSaveTokenAddress")}
          />
        </SectionCard>
      </RowPanel>
    </FormLayout>
  );
};

export default LaunchTokenPumpfun;
