import axios, { AxiosProxyConfig } from "axios";
import { IJupiterSwapInput } from "@/electron/type";
import { PLATFORM_SWAP_FEE_BPS, SOL_MINT_ADDRESS } from "@/electron/constant";
import { logEveryWhere } from "@/electron/service/util";
import { IJupiterBuild } from "./transaction";

const JUPITER_BASE_URL = "https://api.jup.ag/swap/v2";
// a transaction has at most 1232 bytes, the rest is for the steps that we add
const MAX_SWAP_BYTES = 1100;

const getErrorMessage = (err: any): string => {
  const reason = err?.response?.data?.error;
  return typeof reason === "string" ? reason : err?.message;
};

export class JupiterClient {
  getBuild = async (
    input: IJupiterSwapInput,
    walletAddress: string,
    apiKey: string,
    feeAccount: string | null, // null when the fee is not taken from the swap
    proxy?: AxiosProxyConfig,
  ): Promise<[IJupiterBuild | null, Error | null]> => {
    try {
      const isAutoSlippage =
        input.dynamicSlippage || Number(input.slippagePercentage) === 0;
      const response = await axios.get(`${JUPITER_BASE_URL}/build`, {
        params: {
          inputMint: input.inputTokenAddress,
          outputMint: input.outputTokenAddress,
          amount: input.amount,
          taker: walletAddress,
          slippageBps: isAutoSlippage
            ? "rtse"
            : Math.round(input.slippagePercentage * 100),
          wrapAndUnwrapSol: true,
          dynamicSwap: false,
          transactionVersion: 0,
          maxBytes: MAX_SWAP_BYTES,
          ...(feeAccount
            ? { platformFeeBps: PLATFORM_SWAP_FEE_BPS, feeAccount }
            : {}),
        },
        headers: {
          "x-api-key": apiKey,
        },
        proxy,
      });

      return [response?.data, null];
    } catch (err: any) {
      const status = err?.response?.status;
      const message = getErrorMessage(err);
      logEveryWhere({
        message: `JupiterClient getBuild error: status ${status}, ${message}`,
      });
      return [null, Error(`${message} (status code ${status})`)];
    }
  };

  getSolValue = async (
    tokenAddress: string,
    amount: string,
    apiKey: string,
    proxy?: AxiosProxyConfig,
  ): Promise<[string | null, Error | null]> => {
    try {
      const response = await axios.get(`${JUPITER_BASE_URL}/order`, {
        params: {
          inputMint: tokenAddress,
          outputMint: SOL_MINT_ADDRESS,
          amount,
        },
        headers: {
          "x-api-key": apiKey,
        },
        proxy,
      });

      return [response?.data?.outAmount || null, null];
    } catch (err: any) {
      logEveryWhere({
        message: `JupiterClient getSolValue error: status ${err?.response?.status}, ${getErrorMessage(err)}`,
      });
      return [null, err];
    }
  };
}
