import {
  Account,
  Aptos,
  generateUserTransactionHash,
  InputGenerateTransactionOptions,
  SimpleTransaction,
} from "@aptos-labs/ts-sdk";
import {
  ISignedTransaction,
  ITransactionResult,
  sendTransaction,
  TransactionStatus,
} from "./service";

const GAS_MARGIN = 1.5; // e.g. the simulation used 5484 gas, the limit is 8226
const EXPIRE_MARGIN_SECONDS = 10; // nodes behind one endpoint are not equally up to date

type ISendAptosInput = {
  provider: Aptos;
  signer: Account;
  // it reads the sequence number, so it is called when it is this wallet's turn
  buildTransaction: (
    options: InputGenerateTransactionOptions,
  ) => Promise<SimpleTransaction>;
  name: string;
  gasPrice?: number; // in octas, empty: the network's estimate
  timeout?: number;
};

const buildWithGasLimit = async ({
  provider,
  signer,
  buildTransaction,
  gasPrice,
}: ISendAptosInput): Promise<SimpleTransaction> => {
  const draft = await buildTransaction({ gasUnitPrice: gasPrice });
  const [simulation] = await provider.transaction.simulate.simple({
    signerPublicKey: signer.publicKey,
    transaction: draft,
    options: { estimateMaxGasAmount: true },
  });
  if (!simulation?.success) {
    throw new Error(
      `Transaction would fail: ${simulation?.vm_status || "unknown reason"}`,
    );
  }

  return buildTransaction({
    maxGasAmount: Math.ceil(Number(simulation.gas_used) * GAS_MARGIN),
    gasUnitPrice: Number(draft.rawTransaction.gas_unit_price),
    accountSequenceNumber: draft.rawTransaction.sequence_number,
  });
};

const getChainTimeSeconds = async (provider: Aptos): Promise<number> => {
  const [seconds] = await provider.view<[string]>({
    payload: { function: "0x1::timestamp::now_seconds" },
  });
  return Number(seconds);
};

export const sendAptosTransaction = async (
  input: ISendAptosInput,
): Promise<ITransactionResult> => {
  const { provider, signer, name, timeout } = input;

  const sign = async (): Promise<ISignedTransaction> => {
    const transaction = await buildWithGasLimit(input);
    const senderAuthenticator = provider.transaction.sign({
      signer,
      transaction,
    });
    const hash = generateUserTransactionHash({
      transaction,
      senderAuthenticator,
    });
    const expireTime = Number(
      transaction.rawTransaction.expiration_timestamp_secs,
    );
    let isExpired = false;

    const findTransaction = async (): Promise<any> => {
      try {
        return await provider.getTransactionByHash({ transactionHash: hash });
      } catch (err: any) {
        if (err?.status === 404) {
          return null;
        }
        throw err;
      }
    };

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
        const result = await findTransaction();
        if (!result) {
          if (isExpired) {
            return {
              status: TransactionStatus.FAILED,
              error: new Error(
                `Transaction ${hash} expired, the network did not take it`,
              ),
            };
          }
          const chainTime = await getChainTimeSeconds(provider);
          isExpired = chainTime > expireTime + EXPIRE_MARGIN_SECONDS;
          return null;
        }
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
