import { Keypair, Transaction, VersionedTransaction } from "@solana/web3.js";
import {
  IExecuteTransactionNodeConfig,
  IStructuredLogPayload,
} from "@/electron/type";
import { getKeypairFromPrivateKey } from "@/electron/simulator/category/onchain/util";
import { sendSolanaTransaction } from "@/electron/simulator/category/onchain/transaction/solana";
import { SolanaProvider } from "@/electron/simulator/category/onchain/solana";

export class SolanaTransactionExecutor {
  private solanaProvider: SolanaProvider;

  constructor(solanaProvider: SolanaProvider) {
    this.solanaProvider = solanaProvider;
  }

  async executeTransaction(
    config: IExecuteTransactionNodeConfig,
    privateKey: string,
    listNodeEndpoint: string[],
    timeout: number,
    logInfo?: IStructuredLogPayload,
  ): Promise<[string | null, Error | null]> {
    const [connection, , errConnection] =
      this.solanaProvider.getNextProvider(listNodeEndpoint);
    if (!connection) {
      return [null, Error("Cannot get provider: " + errConnection?.message)];
    }

    const [keypair, errKeypair] = getKeypairFromPrivateKey(privateKey);
    if (!keypair) {
      return [null, Error("Invalid private key: " + errKeypair?.message)];
    }

    const txBuffer = Buffer.from(config.transactionData, "base64");
    const { hash, error } = await sendSolanaTransaction({
      connection,
      walletAddress: keypair.publicKey.toBase58(),
      name: "Execute transaction",
      logInfo,
      shouldWait: Boolean(config.shouldWaitTransactionComfirmed),
      timeout,
      sign: async () => {
        const { blockhash, lastValidBlockHeight } =
          await connection.getLatestBlockhash();
        return {
          transactionBinary: this.signTransaction(txBuffer, keypair, blockhash),
          lastValidBlockHeight,
        };
      },
    });
    return [hash, error];
  }

  private signTransaction(
    txBuffer: Buffer,
    keypair: Keypair,
    blockhash: string,
  ): Uint8Array {
    try {
      const versionedTx = VersionedTransaction.deserialize(txBuffer as any);
      versionedTx.message.recentBlockhash = blockhash;
      versionedTx.sign([keypair]);
      return versionedTx.serialize();
    } catch {
      // Fall back to legacy Transaction
      const legacyTx = Transaction.from(txBuffer);
      legacyTx.recentBlockhash = blockhash;
      legacyTx.partialSign(keypair);
      return legacyTx.serialize();
    }
  }
}
