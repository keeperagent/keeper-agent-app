import { Form } from "antd";
import { ISwapJupiterNodeConfig } from "@/electron/type";
import { CHAIN_TYPE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import FormLayout from "../OnchainForm/FormLayout";
import TokenPair from "../OnchainForm/TokenPair";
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

export type ISwapSolanaProps = IProcessorProps<ISwapJupiterNodeConfig>;

type IProps = ISwapSolanaProps & {
  providerName: string;
  defaultVariable: string;
};

const SwapSolana = (props: IProps) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;
  const { providerName, defaultVariable } = props;
  const { translate } = useTranslation();
  const swapInput = config?.swapInput;

  const { form, layoutProps, walletProps, slippageProps, advancedProps } =
    useSwapForm({
      config,
      isModalOpen,
      onCloseModal,
      chainType: CHAIN_TYPE.SOLANA,
      defaultVariable,
      slippageField: "slippagePercentage",
      priceImpactField: "maxPriceImpactPercentage",
      swapValue: {
        slippagePercentage:
          swapInput?.slippagePercentage === undefined
            ? DEFAULT_SLIPPAGE
            : swapInput?.slippagePercentage,
        dynamicSlippage: swapInput?.dynamicSlippage,
        maxPriceImpactPercentage: getMaxPriceImpact(
          swapInput?.maxPriceImpactPercentage,
        ),
        pritorityFeeMicroLamport:
          swapInput?.pritorityFeeMicroLamport || "10000",
      },
      onSave: (baseConfig, newSwapInput) => {
        onSaveNodeConfig({
          ...baseConfig,
          swapInput: {
            ...newSwapInput,
            inputTokenDecimals: 0,
          },
        });
      },
    });

  const feeField = (
    <Form.Item
      name="pritorityFeeMicroLamport"
      label={translate("workflow.maxPriorityFee")}
      tooltip={translate("workflow.maxPriorityFeeTooltip")}
    >
      <VariableInput
        form={form}
        fieldName="pritorityFeeMicroLamport"
        placeholder={translate("workflow.priorityFeePlaceholder")}
      />
    </Form.Item>
  );

  return (
    <FormLayout {...layoutProps}>
      <TokenPair
        form={form}
        tokenExample={translate("wallet.egSolanaTokenAddress")}
      />
      <WalletFields {...walletProps} />
      <RowPanel>
        <SlippageRow {...slippageProps} dynamicSlippageBy={providerName} />
        <AdvancedRow {...advancedProps} feeField={feeField} />
      </RowPanel>
    </FormLayout>
  );
};

export default SwapSolana;
