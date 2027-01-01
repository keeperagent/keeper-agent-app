import { ISwapKyberswapNodeConfig } from "@/electron/type";
import { CHAIN_TYPE, KYBERSWAP_CHAIN_KEY } from "@/electron/constant";
import { useTranslation } from "@/hook";
import FormLayout from "../OnchainForm/FormLayout";
import TokenPair from "../OnchainForm/TokenPair";
import ChainField from "../OnchainForm/ChainField";
import WalletFields from "../OnchainForm/WalletFields";
import SlippageRow from "../OnchainForm/SlippageRow";
import AdvancedRow from "../OnchainForm/AdvancedRow";
import EvmFeeFields from "../OnchainForm/EvmFeeFields";
import { getEvmSwapInput, getEvmSwapValue } from "../OnchainForm/evm";
import { IProcessorProps } from "../OnchainForm/useOnchainForm";
import { useSwapForm } from "../OnchainForm/useSwapForm";
import { RowPanel } from "../OnchainForm/style";
import SourceRow from "./SourceRow";
import {
  CHAIN_CONFIG,
  mapKyberswapContract,
  mapKyberswapContractUrl,
} from "./config";

const NATIVE_TOKEN_ADDRESS = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";
const DEFAULT_DEADLINE = 120; // seconds
const LIST_CHAIN = CHAIN_CONFIG.map((chain) => ({
  ...chain,
  value: chain.chainKey,
}));

const SwapKyberswap = (props: IProcessorProps<ISwapKyberswapNodeConfig>) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;
  const { translate } = useTranslation();
  const swapInput = config?.swapInput;

  const { form, layoutProps, walletProps, slippageProps, advancedProps } =
    useSwapForm({
      config,
      isModalOpen,
      onCloseModal,
      chainType: CHAIN_TYPE.EVM,
      defaultVariable: "TX_HASH_SWAP_KYBERSWAP",
      slippageField: "slippage",
      priceImpactField: "priceImpact",
      swapValue: {
        chainKey: swapInput?.chainKey || KYBERSWAP_CHAIN_KEY.ETHEREUM,
        ...getEvmSwapValue(swapInput, DEFAULT_DEADLINE),
        includedSources: swapInput?.includedSources,
        excludedSources: swapInput?.excludedSources,
      },
      onSave: (baseConfig, newSwapInput) => {
        onSaveNodeConfig({
          ...baseConfig,
          swapInput: getEvmSwapInput(newSwapInput),
        });
      },
    });

  return (
    <FormLayout {...layoutProps}>
      <TokenPair
        form={form}
        tokenExample={translate("wallet.egAddressERC20Token")}
        nativeToken={{
          inputTooltip: translate("workflow.useNativeTokenToSwap"),
          outputTooltip: translate("workflow.receiveNativeTokenAfterSwap"),
          address: NATIVE_TOKEN_ADDRESS,
        }}
      />
      <WalletFields
        {...walletProps}
        chainField={
          <ChainField
            form={form}
            fieldName="chainKey"
            listChain={LIST_CHAIN}
            contractName="KyberSwap: Meta Aggregation Router v2"
            mapContract={mapKyberswapContract}
            mapContractUrl={mapKyberswapContractUrl}
          />
        }
      />
      <RowPanel>
        <SlippageRow {...slippageProps} />
        <SourceRow form={form} />
        <AdvancedRow
          {...advancedProps}
          feeField={<EvmFeeFields form={form} />}
        />
      </RowPanel>
    </FormLayout>
  );
};

export default SwapKyberswap;
