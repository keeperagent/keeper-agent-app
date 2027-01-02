import { useMemo } from "react";
import { ISwapUniswapNodeConfig } from "@/electron/type";
import { CHAIN_TYPE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import FormLayout from "../OnchainForm/FormLayout";
import TokenPair from "../OnchainForm/TokenPair";
import PoolField from "../OnchainForm/PoolField";
import ChainField from "../OnchainForm/ChainField";
import WalletFields from "../OnchainForm/WalletFields";
import SlippageRow from "../OnchainForm/SlippageRow";
import AdvancedRow from "../OnchainForm/AdvancedRow";
import EvmFeeFields from "../OnchainForm/EvmFeeFields";
import { getEvmSwapInput, getEvmSwapValue } from "../OnchainForm/evm";
import { IProcessorProps } from "../OnchainForm/useOnchainForm";
import { useSwapForm } from "../OnchainForm/useSwapForm";
import { RowPanel } from "../OnchainForm/style";
import {
  CHAIN_CONFIG,
  PANCAKESWAP_LIST_CHAIN,
  UNISWAP_LIST_CHAIN,
  mapUniswapContract,
  mapUniswapContractUrl,
  mapPancakeswapContract,
  mapPancakeswapContractUrl,
} from "./config";

type IProps = IProcessorProps<ISwapUniswapNodeConfig> & {
  isPancakeswap?: boolean;
};

const UNISWAP = {
  contractName: "Uniswap Universal Router",
  defaultChainId: 1,
  listChainId: UNISWAP_LIST_CHAIN,
  mapContract: mapUniswapContract,
  mapContractUrl: mapUniswapContractUrl,
};
const PANCAKESWAP = {
  contractName: "PancakeSwap Universal Router",
  defaultChainId: 56,
  listChainId: PANCAKESWAP_LIST_CHAIN,
  mapContract: mapPancakeswapContract,
  mapContractUrl: mapPancakeswapContractUrl,
};
const DEFAULT_DEADLINE = 10; // seconds

const SwapUniswap = (props: IProps) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;
  const { isPancakeswap } = props;
  const { translate } = useTranslation();
  const swapInput = config?.swapInput;
  const provider = isPancakeswap ? PANCAKESWAP : UNISWAP;

  const { form, layoutProps, walletProps, slippageProps, advancedProps } =
    useSwapForm({
      config,
      isModalOpen,
      onCloseModal,
      chainType: CHAIN_TYPE.EVM,
      defaultVariable: "TX_HASH_SWAP_TOKEN",
      slippageField: "slippage",
      priceImpactField: "priceImpact",
      swapValue: {
        chainId: swapInput?.chainId || provider.defaultChainId,
        poolAddress: swapInput?.poolAddress,
        ...getEvmSwapValue(swapInput, DEFAULT_DEADLINE),
      },
      onSave: (baseConfig, newSwapInput) => {
        onSaveNodeConfig({
          ...baseConfig,
          isUniswap: !isPancakeswap,
          isPancakeSwap: Boolean(isPancakeswap),
          swapInput: getEvmSwapInput(newSwapInput),
        });
      },
    });

  const listChain = useMemo(
    () =>
      provider.listChainId.flatMap((chainId) =>
        CHAIN_CONFIG.filter((chain) => chain.chainId === chainId).map(
          (chain) => ({ ...chain, value: chainId }),
        ),
      ),
    [provider],
  );

  return (
    <FormLayout {...layoutProps}>
      <TokenPair
        form={form}
        tokenExample={translate("wallet.egAddressERC20Token")}
        nativeToken={{
          inputTooltip: translate("workflow.useNativeTokenAsInput"),
          outputTooltip: translate("workflow.useNativeTokenAsOutput"),
        }}
      />
      <WalletFields
        {...walletProps}
        topField={<PoolField form={form} />}
        chainField={
          <ChainField
            form={form}
            fieldName="chainId"
            listChain={listChain}
            contractName={provider.contractName}
            mapContract={provider.mapContract}
            mapContractUrl={provider.mapContractUrl}
          />
        }
      />
      <RowPanel>
        <SlippageRow {...slippageProps} />
        <AdvancedRow
          {...advancedProps}
          feeField={<EvmFeeFields form={form} />}
        />
      </RowPanel>
    </FormLayout>
  );
};

export default SwapUniswap;
