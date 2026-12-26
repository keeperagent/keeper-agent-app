import { ethers } from "ethers";
import Big from "big.js";
import { TOKEN_TYPE } from "@/electron/constant";
import type { EVMProvider } from "@/electron/simulator/category/onchain/evm";

const BALANCE_TIMEOUT_MS = 15_000;

type ISwapAmount = {
  amount: string;
  isInputNativeToken: boolean;
  inputTokenAddress: string;
};

// is the amount valid, and does the wallet have it
export const checkSwapAmount = async (
  evmProvider: EVMProvider,
  listNodeEndpoint: string[],
  input: ISwapAmount,
  walletAddress: string,
): Promise<Error | null> => {
  if (isNaN(Number(input.amount)) || Number(input.amount) <= 0) {
    return Error("amount must greater or equal to 0");
  }

  const [balance, err] = await evmProvider.getWalletBalance(
    listNodeEndpoint,
    input.isInputNativeToken
      ? TOKEN_TYPE.NATIVE_TOKEN
      : TOKEN_TYPE.EVM_ERC20_TOKEN,
    walletAddress,
    input.inputTokenAddress,
    BALANCE_TIMEOUT_MS,
  );
  if (err) {
    return err;
  }

  if (Number(balance) < Number(input.amount)) {
    return Error("not enough balance");
  }

  return null;
};

// Rounds down to the decimals of the token, parseUnits() refuses more. Big.js keeps it exact
export const toTokenUnits = (
  amount: string,
  tokenDecimal: number,
): ethers.BigNumber => {
  const roundedAmount = new Big(amount).toFixed(tokenDecimal, Big.roundDown);
  return ethers.utils.parseUnits(roundedAmount, tokenDecimal);
};
