import { Form } from "antd";
import { ISwapCetusNodeConfig } from "@/electron/type";
import { CHAIN_TYPE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import FormLayout from "../OnchainForm/FormLayout";
import TokenPair from "../OnchainForm/TokenPair";
import PoolField from "../OnchainForm/PoolField";
import WalletFields from "../OnchainForm/WalletFields";
import SlippageRow, {
  DEFAULT_SLIPPAGE,
  getMaxPriceImpact,
} from "../OnchainForm/SlippageRow";
import AdvancedRow from "../OnchainForm/AdvancedRow";
import VariableInput from "../OnchainForm/VariableInput";
import { IProcessorProps } from "../OnchainForm/useOnchainForm";
import { useSwapForm } from "../OnchainForm/useSwapForm";
import { RowPanel } from "../OnchainForm/style";

const SwapCetus = (props: IProcessorProps<ISwapCetusNodeConfig>) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;
  const { translate } = useTranslation();
  const swapInput = config?.swapInput;

  const { form, layoutProps, walletProps, slippageProps, advancedProps } =
    useSwapForm({
      config,
      isModalOpen,
      onCloseModal,
      chainType: CHAIN_TYPE.SUI,
      defaultVariable: "TX_HASH_SWAP_CETUS",
      slippageField: "slippagePercentage",
      priceImpactField: "priceImpactPercentage",
      swapValue: {
        poolAddress: swapInput?.poolAddress,
        slippagePercentage: swapInput?.slippagePercentage || DEFAULT_SLIPPAGE,
        priceImpactPercentage: getMaxPriceImpact(
          swapInput?.priceImpactPercentage,
        ),
        gasPrice: swapInput?.gasPrice?.toString() || "0",
      },
      onSave: (baseConfig, newSwapInput) => {
        onSaveNodeConfig({ ...baseConfig, swapInput: newSwapInput });
      },
    });

  const feeField = (
    <Form.Item name="gasPrice" label={translate("workflow.gasPriceMist")}>
      <VariableInput
        form={form}
        fieldName="gasPrice"
        placeholder={translate("workflow.gasPricePlaceholder")}
      />
    </Form.Item>
  );

  return (
    <FormLayout {...layoutProps}>
      <TokenPair form={form} tokenExample={translate("wallet.egSuiCoinType")} />
      <WalletFields {...walletProps} topField={<PoolField form={form} />} />
      <RowPanel>
        <SlippageRow {...slippageProps} />
        <AdvancedRow {...advancedProps} feeField={feeField} />
      </RowPanel>
    </FormLayout>
  );
};

export default SwapCetus;
