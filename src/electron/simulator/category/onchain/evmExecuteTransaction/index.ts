import { ethers } from "ethers";
import { EVMProvider } from "@/electron/simulator/category/onchain/evm";
import { getEvmWallet } from "@/electron/simulator/category/onchain/util";
import {
  IExecuteTransactionNodeConfig,
  IStructuredLogPayload,
} from "@/electron/type";
import { sendEvmTransaction } from "@/electron/simulator/category/onchain/transaction/evm";
import {
  estimateEvmGas,
  getEvmGasFee,
  zero,
} from "@/electron/simulator/category/onchain/transaction/evmGas";

export class EvmTransactionExecutor {
  private evmProvider: EVMProvider;

  constructor() {
    this.evmProvider = new EVMProvider();
  }

  async executeSingleTransaction(
    input: IExecuteTransactionNodeConfig,
    listNodeEndpoint: string[],
    privateKey: string,
    timeout: number,
    logInfo?: IStructuredLogPayload,
  ): Promise<[string | null, Error | null]> {
    const [provider, , errProvider] =
      this.evmProvider.getNextProvider(listNodeEndpoint);
    if (!provider || errProvider) {
      return [null, Error("can not get provider " + errProvider?.message)];
    }

    const wallet = getEvmWallet(privateKey, provider);
    return this.executeTransaction(input, provider, wallet, timeout, logInfo);
  }

  executeTransaction = async (
    input: IExecuteTransactionNodeConfig,
    provider: ethers.providers.JsonRpcProvider,
    wallet: ethers.Wallet,
    timeout: number,
    logInfo?: IStructuredLogPayload,
  ): Promise<[string | null, Error | null]> => {
    const gasPriceStr = input.gasPrice || "";
    const gasLimitStr = input.gasLimit || "";
    const isCustomGasLimit = gasLimitStr !== "" && gasLimitStr !== "0";
    const isCustomGasPrice = gasPriceStr !== "" && gasPriceStr !== "0";

    const transactionValue = input.transactionValue || zero;

    const [estimatedGasLimit, errGasLimit] = await estimateEvmGas(provider, {
      to: input?.toAddress || "",
      data: input?.transactionData,
      from: wallet?.address,
      value: transactionValue.toString(),
    });
    if (errGasLimit) {
      return [null, errGasLimit];
    }

    const gasLimit: ethers.BigNumber | null = isCustomGasLimit
      ? ethers.BigNumber.from(gasLimitStr)
      : estimatedGasLimit;

    const gasFee = await getEvmGasFee(provider, {
      transactionType: input.transactionType,
      isUseCustomGasPrice: isCustomGasPrice,
      gasPrice: isCustomGasPrice
        ? ethers.utils.parseUnits(gasPriceStr, "gwei")
        : undefined,
      maxFeePerGas: input.maxFeePerGas,
      maxPriorityFeePerGas: input.maxPriorityFeePerGas,
    });

    const txRequest: ethers.providers.TransactionRequest = {
      data: input?.transactionData,
      to: input?.toAddress ? input?.toAddress : undefined,
      value: transactionValue,
      from: wallet?.address,
      ...gasFee,
      gasLimit: gasLimit || undefined,
    };

    const { hash, error } = await sendEvmTransaction({
      wallet,
      request: txRequest,
      name: "Execute transaction",
      logInfo,
      shouldWait: Boolean(input.shouldWaitTransactionComfirmed),
      timeout,
    });
    return [hash, error];
  };
}
