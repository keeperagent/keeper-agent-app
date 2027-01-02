import {
  ComputeBudgetProgram,
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import fs from "fs-extra";
import { sendSolanaTransaction } from "@/electron/simulator/category/onchain/transaction/solana";
import type { ITransactionResult } from "@/electron/simulator/category/onchain/transaction/service";
import { PriorityFee } from "./types";

export const sendTx = async (
  connection: Connection,
  tx: Transaction,
  payer: PublicKey,
  signers: Keypair[],
  priorityFees: PriorityFee,
  timeout?: number,
  name: string = "Pump.fun create token",
): Promise<ITransactionResult> => {
  const newTx = new Transaction();
  if (priorityFees.unitLimit) {
    newTx.add(
      ComputeBudgetProgram.setComputeUnitLimit({
        units: priorityFees.unitLimit,
      }),
    );
  }
  if (priorityFees.unitPrice) {
    newTx.add(
      ComputeBudgetProgram.setComputeUnitPrice({
        microLamports: Math.ceil(priorityFees.unitPrice),
      }),
    );
  }
  newTx.add(tx);

  return sendSolanaTransaction({
    connection,
    walletAddress: payer.toBase58(),
    name,
    shouldWait: true,
    timeout,
    shouldSimulate: true,
    sign: async () => {
      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash("finalized");
      const message = new TransactionMessage({
        payerKey: payer,
        recentBlockhash: blockhash,
        instructions: newTx.instructions,
      }).compileToV0Message();
      const versionedTx = new VersionedTransaction(message);
      versionedTx.sign(signers);
      return {
        transactionBinary: versionedTx.serialize(),
        lastValidBlockHeight,
      };
    },
  });
};

export const getImageBlob = async (
  imageUrl: string,
): Promise<[Blob | undefined, Error | null]> => {
  try {
    const isHttp = /^https?:\/\//i.test(imageUrl);

    if (isHttp) {
      const response = await fetch(imageUrl);
      if (!response.ok) {
        return [
          undefined,
          new Error(`Failed to fetch image: ${response.status}`),
        ];
      }
      const contentType = response.headers.get("content-type") || "image/png";
      const buffer = Buffer.from(await response.arrayBuffer());
      const fileBlob = new Blob([buffer], { type: contentType });
      return [fileBlob, null];
    }

    // Local file path
    const imageData = fs.readFileSync(imageUrl);
    const fileBlob = new Blob([imageData], { type: "image/png" });
    return [fileBlob, null];
  } catch (err: any) {
    return [undefined, new Error(err?.message)];
  }
};
