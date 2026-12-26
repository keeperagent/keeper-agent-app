import {
  Account,
  Aptos,
  generateUserTransactionHash,
  SimpleTransaction,
} from "@aptos-labs/ts-sdk";
import {
  ISignedTransaction,
  ITransactionResult,
  sendTransaction,
  TransactionStatus,
} from "./service";

type ISendAptosInput = {
  provider: Aptos;
  signer: Account;
  // it reads the sequence number, so it is called when it is this wallet's turn
  buildTransaction: () => Promise<SimpleTransaction>;
  name: string;
  timeout?: number;
};

export const sendAptosTransaction = async ({
  provider,
  signer,
  buildTransaction,
  name,
  timeout,
}: ISendAptosInput): Promise<ITransactionResult> => {
  const sign = async (): Promise<ISignedTransaction> => {
    const transaction = await buildTransaction();
    const senderAuthenticator = provider.transaction.sign({
      signer,
      transaction,
    });
    const hash = generateUserTransactionHash({
      transaction,
      senderAuthenticator,
    });

    return {
      hash,
      broadcast: () =>
        provider.transaction.submit.simple({
          transaction,
          senderAuthenticator,
        }),
      isRejected: async (err: any) =>
        err?.status >= 400 && err?.status < 500 && err?.status !== 408,
      getResult: async () => {
        const result: any = await provider.getTransactionByHash({
          transactionHash: hash,
        });
        if (result.type === "pending_transaction") {
          return null;
        }
        if (!result.success) {
          return {
            status: TransactionStatus.FAILED,
            error: new Error(`Transaction ${hash} failed: ${result.vm_status}`),
          };
        }
        return { status: TransactionStatus.SUCCESS };
      },
    };
  };

  return sendTransaction({
    name,
    chain: "aptos",
    walletAddress: signer.accountAddress.toString(),
    sign,
    shouldWait: true,
    timeout,
    isQueueHeldUntilDone: true, // the next one needs the next sequence number
  });
};
