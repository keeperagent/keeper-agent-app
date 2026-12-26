import { ethers } from "ethers";
import { EVM_TRANSACTION_TYPE } from "@/electron/constant";

export const zero = ethers.BigNumber.from(0);

type IEvmGasInput = {
  transactionType?: string;
  isUseCustomGasPrice: boolean;
  // only used with a custom gas price
  gasPrice?: ethers.BigNumber;
  maxFeePerGas?: ethers.BigNumber;
  maxPriorityFeePerGas?: ethers.BigNumber;
};

type IEvmGasFee = Pick<
  ethers.providers.TransactionRequest,
  "type" | "gasPrice" | "maxFeePerGas" | "maxPriorityFeePerGas"
>;

// also fails when the transaction itself would fail, so nothing is sent then
export const estimateEvmGas = async (
  provider: ethers.providers.JsonRpcProvider,
  request: { to: string; data: any; from: string; value: string },
): Promise<[ethers.BigNumber | null, Error | null]> => {
  try {
    const gasEstimate = await provider?.estimateGas(request);
    return [gasEstimate, null];
  } catch (err: any) {
    return [null, err];
  }
};

// the price part of a transaction: the custom price, or what the network suggests now
export const getEvmGasFee = async (
  provider: ethers.providers.JsonRpcProvider,
  input: IEvmGasInput,
): Promise<IEvmGasFee> => {
  let { gasPrice, maxFeePerGas, maxPriorityFeePerGas } = input;
  if (!input.isUseCustomGasPrice) {
    const suggestedGasFee = await provider?.getFeeData();
    gasPrice = suggestedGasFee.gasPrice || zero;
    maxFeePerGas = suggestedGasFee.maxFeePerGas || zero;
    maxPriorityFeePerGas = suggestedGasFee.maxPriorityFeePerGas || zero;
  }

  if (input.transactionType === EVM_TRANSACTION_TYPE.EIP_1559) {
    return { type: 2, maxFeePerGas, maxPriorityFeePerGas };
  }
  return { type: 1, gasPrice };
};
