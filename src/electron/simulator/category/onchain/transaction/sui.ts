import { SuiClient } from "@mysten/sui/client";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { Transaction, TransactionDataBuilder } from "@mysten/sui/transactions";
import {
  ISignedTransaction,
  ITransactionResult,
  sendTransaction,
  TransactionStatus,
} from "./service";

const LIST_REJECTED_TYPE = ["InvalidParams", "TransactionExecutionClientError"];

type ISendSuiInput = {
  client: SuiClient;
  signer: Ed25519Keypair;
  // it picks the coins of the wallet, so it is called when it is this wallet's turn
  buildTransaction: () => Promise<Transaction>;
  name: string;
  shouldWait: boolean;
  timeout?: number;
};

export const sendSuiTransaction = async ({
  client,
  signer,
  buildTransaction,
  name,
  shouldWait,
  timeout,
}: ISendSuiInput): Promise<ITransactionResult> => {
  const walletAddress = signer.toSuiAddress();

  const sign = async (): Promise<ISignedTransaction> => {
    const transaction = await buildTransaction();
    transaction.setSenderIfNotSet(walletAddress);
    const transactionBytes = await transaction.build({ client });
    const { bytes, signature } = await signer.signTransaction(transactionBytes);
    const digest = TransactionDataBuilder.getDigestFromBytes(transactionBytes);

    // A failed Sui transaction also has a digest, so its status must be read.
    // Throws while the endpoint does not know the transaction
    const getResult = async () => {
      const { effects } = await client.getTransactionBlock({
        digest,
        options: { showEffects: true },
      });
      if (!effects?.status) {
        return null;
      }
      if (effects.status.status !== "success") {
        return {
          status: TransactionStatus.FAILED as const,
          error: new Error(
            `Transaction ${digest} failed: ${effects.status.error || "unknown reason"}`,
          ),
        };
      }
      return { status: TransactionStatus.SUCCESS as const };
    };

    return {
      hash: digest,
      broadcast: () =>
        client.executeTransactionBlock({ transactionBlock: bytes, signature }),
      isRejected: async (err: any) => {
        const result = await getResult().catch(() => null);
        return !result && LIST_REJECTED_TYPE.includes(err?.type);
      },
      getResult,
    };
  };

  return sendTransaction({
    name,
    chain: "sui",
    walletAddress,
    sign,
    shouldWait,
    timeout,
    isQueueHeldUntilDone: true, // the next one uses the coins that this one leaves
  });
};
