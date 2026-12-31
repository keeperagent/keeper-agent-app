import type { SuiGrpcClient } from "@mysten/sui/grpc";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { Transaction, TransactionDataBuilder } from "@mysten/sui/transactions";
import {
  ISignedTransaction,
  ITransactionResult,
  sendTransaction,
  TransactionStatus,
} from "./service";

const REJECTED_CODE = "INVALID_ARGUMENT"; // the node checked the transaction and refused it

type ISendSuiInput = {
  client: SuiGrpcClient;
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
    const { signature } = await signer.signTransaction(transactionBytes);
    const digest = TransactionDataBuilder.getDigestFromBytes(transactionBytes);

    // A failed Sui transaction also has a digest, so its status must be read.
    // Throws while the endpoint does not know the transaction
    const getResult = async () => {
      const { Transaction: successTransaction, FailedTransaction } =
        await client.getTransaction({ digest, include: { effects: true } });
      const status = (successTransaction || FailedTransaction)?.status;
      if (!status) {
        return null;
      }
      if (!status.success) {
        return {
          status: TransactionStatus.FAILED as const,
          error: new Error(
            `Transaction ${digest} failed: ${status.error?.message || "unknown reason"}`,
          ),
        };
      }
      return { status: TransactionStatus.SUCCESS as const };
    };

    return {
      hash: digest,
      broadcast: () =>
        client.executeTransaction({
          transaction: transactionBytes,
          signatures: [signature],
        }),
      isRejected: async (err: any) => {
        const result = await getResult().catch(() => null);
        return !result && err?.code === REJECTED_CODE;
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
