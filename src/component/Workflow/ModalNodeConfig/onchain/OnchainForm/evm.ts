import { EVM_TRANSACTION_TYPE } from "@/electron/constant";
import { ISwapEVMInput, ISwapKyberswapInput } from "@/electron/type";
import { DEFAULT_SLIPPAGE, getMaxPriceImpact } from "./SlippageRow";

export const getEvmSwapValue = (
  swapInput: ISwapEVMInput | ISwapKyberswapInput | undefined,
  defaultDeadline: number, // seconds
) => ({
  isInputNativeToken: swapInput?.isInputNativeToken,
  isOutputNativeToken: swapInput?.isOutputNativeToken,
  slippage: swapInput?.slippage || DEFAULT_SLIPPAGE,
  priceImpact: getMaxPriceImpact(swapInput?.priceImpact),
  dealineInSecond: swapInput?.dealineInSecond || defaultDeadline,
  gasLimit: swapInput?.gasLimit?.toString() || "",
  gasPrice: swapInput?.gasPrice?.toString() || "",
});

// "" and "0" mean that the app chooses the gas
const isCustomGas = (gas: string) => gas !== "0" && gas !== "";

export const getEvmSwapInput = (swapInput: any) => ({
  ...swapInput,
  inputTokenDecimal: 0,
  outputTokenDecimal: 0,
  isUseCustomGasLimit: isCustomGas(swapInput?.gasLimit),
  transactionType: EVM_TRANSACTION_TYPE.LEGACY,
  isUseCustomGasPrice: isCustomGas(swapInput?.gasPrice),
});
