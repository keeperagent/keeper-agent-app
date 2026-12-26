import { Connection, SendTransactionError } from "@solana/web3.js";
import bs58 from "bs58";
import { sleep } from "@/electron/simulator/util";
import type { IStructuredLogPayload } from "@/electron/type";
import {
  ISignedTransaction,
  ITransactionResult,
  sendTransaction,
  TransactionStatus,
} from "./service";

const POLL_INTERVAL_MS = 1_000;
const MAX_SIGN_ATTEMPT = 10;
const SIGNATURE_LIFETIME_MS = 5 * 60_000;

// signature -> when it was sent
const mapSentSignature: Map<string, number> = new Map();

type ISignedSolanaTransaction = {
  transactionBinary: Uint8Array;
  lastValidBlockHeight: number;
};

type ISendSolanaInput = {
  connection: Connection;
  walletAddress: string;
  // with a new blockhash each time it is called
  sign: () => Promise<ISignedSolanaTransaction>;
  name: string;
  logInfo?: IStructuredLogPayload; // only outside a workflow, a node has its own
  shouldWait: boolean;
  timeout?: number;
  shouldSimulate?: boolean; // the endpoint tries it first and refuses it when it would fail
};

const getSignature = (transactionBinary: Uint8Array): string =>
  bs58.encode(transactionBinary.subarray(1, 65));

// Two equal transfers with the same blockhash are the same transaction for the network: it runs
// only once. So sign again until it differs from the ones that were sent
const signUnique = async (
  sign: () => Promise<ISignedSolanaTransaction>,
): Promise<ISignedSolanaTransaction & { signature: string }> => {
  const now = Date.now();
  mapSentSignature.forEach((sentAt, signature) => {
    if (now - sentAt > SIGNATURE_LIFETIME_MS) {
      mapSentSignature.delete(signature);
    }
  });

  for (let attempt = 0; attempt < MAX_SIGN_ATTEMPT; attempt++) {
    const signedTransaction = await sign();
    const signature = getSignature(signedTransaction.transactionBinary);
    if (!mapSentSignature.has(signature)) {
      return { ...signedTransaction, signature };
    }
    await sleep(500);
  }
  throw new Error("The same transaction was already sent");
};

export const sendSolanaTransaction = async ({
  connection,
  walletAddress,
  sign,
  name,
  logInfo,
  shouldWait,
  timeout,
  shouldSimulate,
}: ISendSolanaInput): Promise<ITransactionResult> => {
  const signSolana = async (): Promise<ISignedTransaction> => {
    const { transactionBinary, signature, lastValidBlockHeight } =
      await signUnique(sign);
    let isExpired = false;

    const send = (skipPreflight: boolean) =>
      connection.sendRawTransaction(transactionBinary, {
        maxRetries: 0,
        skipPreflight,
      });

    const getResult = async () => {
      const { value } = await connection.getSignatureStatuses([signature], {
        searchTransactionHistory: isExpired,
      });
      const status = value[0];
      if (status?.err) {
        return {
          status: TransactionStatus.FAILED as const,
          error: new Error(
            `Transaction ${signature} failed: ${JSON.stringify(status.err)}`,
          ),
        };
      }
      if (status) {
        const isConfirmed =
          status.confirmations === null ||
          status.confirmationStatus === "confirmed" ||
          status.confirmationStatus === "finalized";
        return isConfirmed
          ? { status: TransactionStatus.SUCCESS as const }
          : null;
      }

      // it counts as expired only when it is still not found one check later
      if (isExpired) {
        return {
          status: TransactionStatus.FAILED as const,
          error: new Error(
            `Transaction ${signature} expired, the network did not take it`,
          ),
        };
      }
      const blockHeight = await connection.getBlockHeight("confirmed");
      isExpired = blockHeight > lastValidBlockHeight;
      return null;
    };

    return {
      hash: signature,
      broadcast: () => {
        mapSentSignature.set(signature, Date.now());
        return send(!shouldSimulate);
      },
      rebroadcast: () => send(true), // a busy network drops transactions
      isRejected: async (err: any) =>
        err instanceof SendTransactionError &&
        !/already.{0,10}processed/i.test(err.message),
      getResult,
    };
  };

  return sendTransaction({
    name,
    logInfo,
    chain: "solana",
    walletAddress,
    sign: signSolana,
    shouldWait,
    timeout,
    pollInterval: POLL_INTERVAL_MS,
  });
};
