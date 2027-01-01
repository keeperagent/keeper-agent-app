import axios, { AxiosProxyConfig } from "axios";
import { IJupiterSwapInput } from "@/electron/type";
import { PLATFORM_SWAP_FEE_BPS, SOL_MINT_ADDRESS } from "@/electron/constant";
import { logEveryWhere } from "@/electron/service/util";
import type { IJupiterBuild } from "@/electron/simulator/category/onchain/jupiter/transaction";

const DFLOW_BASE_URL = "https://quote-api.dflow.net";
type IApiInstruction = IJupiterBuild["swapInstruction"];

export type IDflowFee = {
  feeAccount: string;
  mode: "inputMint" | "outputMint";
};

export type IDflowQuote = {
  outAmount: string;
  slippageBps: number;
  priceImpactPct: string; // "0.001" is 0.1%
};

export type IDflowSwapInstructions = {
  computeBudgetInstructions: IApiInstruction[];
  setupInstructions: IApiInstruction[];
  swapInstruction: IApiInstruction;
  cleanupInstructions: IApiInstruction[];
  otherInstructions: IApiInstruction[];
  addressLookupTableAddresses: string[];
  blockhashWithMetadata: { blockhash: string; lastValidBlockHeight: number };
};

const getErrorMessage = (err: any): string => {
  const data = err?.response?.data;
  const reason = data?.msg || data?.error || data;
  return typeof reason === "string" && reason ? reason : err?.message;
};

const getRequestError = (action: string, err: any): Error => {
  const status = err?.response?.status;
  const message = getErrorMessage(err);
  logEveryWhere({
    message: `DflowClient ${action} error: status ${status}, ${message}`,
  });
  return Error(`${message} (status code ${status})`);
};

export class DflowClient {
  getQuote = async (
    input: IJupiterSwapInput,
    apiKey: string,
    fee: IDflowFee | null, // null when the fee is not taken from the swap
    onlyDirectRoutes: boolean,
    proxy?: AxiosProxyConfig,
  ): Promise<[IDflowQuote | null, Error | null]> => {
    try {
      const isAutoSlippage =
        input.dynamicSlippage || Number(input.slippagePercentage) === 0;
      let slippageBps: string | number = "auto";
      if (!isAutoSlippage) {
        slippageBps = Math.round(input.slippagePercentage * 100);
      }

      const params: Record<string, string | number | boolean> = {
        inputMint: input.inputTokenAddress,
        outputMint: input.outputTokenAddress,
        amount: input.amount,
        slippageBps,
      };
      if (onlyDirectRoutes) {
        params.onlyDirectRoutes = true;
      }
      if (fee) {
        params.platformFeeBps = PLATFORM_SWAP_FEE_BPS;
        params.platformFeeMode = fee.mode;
      }

      const response = await axios.get(`${DFLOW_BASE_URL}/quote`, {
        params,
        headers: {
          "x-api-key": apiKey,
        },
        proxy,
      });

      return [response?.data, null];
    } catch (err: any) {
      return [null, getRequestError("getQuote", err)];
    }
  };

  getSwapInstructions = async (
    quote: IDflowQuote,
    walletAddress: string,
    feeAccount: string | null,
    apiKey: string,
    proxy?: AxiosProxyConfig,
  ): Promise<[IDflowSwapInstructions | null, Error | null]> => {
    try {
      const body: Record<string, unknown> = {
        userPublicKey: walletAddress,
        quoteResponse: quote,
        wrapAndUnwrapSol: true,
      };
      if (feeAccount) {
        body.feeAccount = feeAccount;
      }

      const response = await axios.post(
        `${DFLOW_BASE_URL}/swap-instructions`,
        body,
        {
          headers: {
            "x-api-key": apiKey,
          },
          proxy,
        },
      );

      return [response?.data, null];
    } catch (err: any) {
      return [null, getRequestError("getSwapInstructions", err)];
    }
  };

  getSolValue = async (
    tokenAddress: string,
    amount: string,
    apiKey: string,
    proxy?: AxiosProxyConfig,
  ): Promise<[string | null, Error | null]> => {
    try {
      const response = await axios.get(`${DFLOW_BASE_URL}/quote`, {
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
      return [null, getRequestError("getSolValue", err)];
    }
  };
}
