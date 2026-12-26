import { ethers } from "ethers";
import { ERC20_ABI } from "@/electron/simulator/category/onchain/abi/erc20";
import type { IStructuredLogPayload } from "@/electron/type";
import {
  ISignedTransaction,
  ITransactionResult,
  sendTransaction,
  TransactionStatus,
} from "./service";

// how long to trust the nonce we saved. After this, the sent transaction may be dropped, so only
// the blockchain knows the next one
const NONCE_TRUST_MS = 60_000;
// the node may still have, or still get, the transaction after these answers
const UNCLEAR_ANSWER_PATTERN =
  /already known|already imported|known transaction|timed? ?out|internal error/i;

// chain + wallet -> the next free nonce. An endpoint can be a few seconds behind the last transaction
const mapNextNonce: Map<string, { nonce: number; savedAt: number }> = new Map();

type ISendEvmInput = {
  wallet: ethers.Wallet; // connected to the endpoint that is used from quote to result
  request: ethers.providers.TransactionRequest; // without a nonce
  name: string;
  logInfo?: IStructuredLogPayload; // only outside a workflow, a node has its own
  shouldWait: boolean;
  timeout?: number;
  isRepeatable?: boolean;
};

const getNextNonce = async (
  nonceKey: string,
  walletAddress: string,
  provider: ethers.providers.JsonRpcProvider,
): Promise<number> => {
  const pendingNonce = await provider.getTransactionCount(
    walletAddress,
    "pending",
  );
  const saved = mapNextNonce.get(nonceKey);
  if (!saved || Date.now() - saved.savedAt > NONCE_TRUST_MS) {
    return pendingNonce;
  }
  return Math.max(pendingNonce, saved.nonce);
};

const buildRequest = (
  request: ethers.providers.TransactionRequest,
): ethers.providers.TransactionRequest => {
  const { gasPrice, maxFeePerGas, maxPriorityFeePerGas, ...rest } = request;
  // ethers refuses a transaction that has both kinds of price
  if (request.type === 2) {
    return { ...rest, maxFeePerGas, maxPriorityFeePerGas };
  }
  return { ...rest, gasPrice };
};

// the error of the blockchain node, null when the request itself failed (network, proxy, timeout)
const getRpcErrorMessage = (err: any): string | null => {
  if (typeof err?.code === "number") {
    return err?.message || "";
  }
  try {
    return JSON.parse(err?.body)?.error?.message || null;
  } catch {
    return null;
  }
};

export const sendEvmTransaction = async ({
  wallet,
  request,
  name,
  logInfo,
  shouldWait,
  timeout,
  isRepeatable,
}: ISendEvmInput): Promise<ITransactionResult> => {
  const provider = wallet.provider as ethers.providers.JsonRpcProvider;
  const { chainId } = await provider.getNetwork();
  const nonceKey = `${chainId}_${wallet.address}`;

  const sign = async (): Promise<ISignedTransaction> => {
    const nonce = await getNextNonce(nonceKey, wallet.address, provider);
    const populatedRequest = await wallet.populateTransaction({
      ...buildRequest(request),
      chainId,
      nonce,
    });
    const rawTransaction = await wallet.signTransaction(populatedRequest);
    const hash = ethers.utils.keccak256(rawTransaction);

    return {
      hash,
      broadcast: async () => {
        await provider.send("eth_sendRawTransaction", [rawTransaction]);
        mapNextNonce.set(nonceKey, { nonce: nonce + 1, savedAt: Date.now() });
      },
      isRejected: async (err: any) => {
        mapNextNonce.delete(nonceKey);
        const rpcErrorMessage = getRpcErrorMessage(err);
        if (
          rpcErrorMessage === null ||
          UNCLEAR_ANSWER_PATTERN.test(rpcErrorMessage)
        ) {
          return false;
        }
        const sentTransaction = await provider.send(
          "eth_getTransactionByHash",
          [hash],
        );
        return !sentTransaction;
      },
      getResult: async () => {
        const receipt = await provider.send("eth_getTransactionReceipt", [
          hash,
        ]);
        if (!receipt?.blockNumber) {
          return null;
        }
        if (receipt.status && Number(receipt.status) === 0) {
          return {
            status: TransactionStatus.FAILED,
            error: new Error(`Transaction ${hash} failed on the blockchain`),
          };
        }
        return { status: TransactionStatus.SUCCESS };
      },
    };
  };

  return sendTransaction({
    name,
    logInfo,
    chain: `evm_${chainId}`,
    walletAddress: wallet.address,
    sign,
    shouldWait,
    timeout,
    isRepeatable,
  });
};

// throws when the approval is not done
export const approveEvmToken = async ({
  wallet,
  tokenAddress,
  spenderAddress,
  gasPrice,
  name,
  timeout,
}: {
  wallet: ethers.Wallet;
  tokenAddress: string;
  spenderAddress: string;
  gasPrice?: ethers.BigNumberish;
  name: string;
  timeout?: number;
}): Promise<string> => {
  const contract = new ethers.Contract(tokenAddress, ERC20_ABI, wallet);
  const request = await contract.populateTransaction.approve(
    spenderAddress,
    ethers.constants.MaxUint256,
  );
  const { hash, error } = await sendEvmTransaction({
    wallet,
    request: { ...request, gasPrice },
    name,
    shouldWait: true,
    timeout,
    isRepeatable: true,
  });
  if (error || !hash) {
    throw error || new Error(`${name} failed`);
  }
  return hash;
};
