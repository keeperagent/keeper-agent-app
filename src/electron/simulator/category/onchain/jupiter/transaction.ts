import bs58 from "bs58";
import {
  AddressLookupTableAccount,
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import { PLATFORM_SOL_WALLET } from "@/electron/constant";

const MAX_COMPUTE_UNIT = 1_400_000;
const COMPUTE_UNIT_BUFFER = 1.2;
const DEFAULT_MAX_PRIORITY_FEE = 10_000; // lamports
const MICRO_LAMPORT_PER_LAMPORT = 1_000_000;
const COMPUTE_UNIT_PRICE_TYPE = 3; // first byte of the step that sets the price

type IApiInstruction = {
  programId: string;
  accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[];
  data: string; // base64
};

export type IJupiterBuild = {
  outAmount: string;
  slippageBps: number;
  priceImpactPct: string; // "0.001" is 0.1%
  computeBudgetInstructions: IApiInstruction[];
  setupInstructions: IApiInstruction[];
  swapInstruction: IApiInstruction;
  cleanupInstruction: IApiInstruction | null;
  otherInstructions: IApiInstruction[];
  addressesByLookupTableAddress: Record<string, string[]> | null;
  blockhashWithMetadata: { blockhash: number[]; lastValidBlockHeight: number };
};

type IBuildTransactionInput = {
  connection: Connection;
  build: IJupiterBuild;
  wallet: PublicKey;
  feeLamports: string;
  maxPriorityFee: number; // lamports, 0 is the default
};

const toInstruction = (instruction: IApiInstruction): TransactionInstruction =>
  new TransactionInstruction({
    programId: new PublicKey(instruction.programId),
    keys: instruction.accounts.map((account) => ({
      pubkey: new PublicKey(account.pubkey),
      isSigner: account.isSigner,
      isWritable: account.isWritable,
    })),
    data: Buffer.from(instruction.data, "base64"),
  });

const getLookupTables = (build: IJupiterBuild): AddressLookupTableAccount[] =>
  Object.entries(build.addressesByLookupTableAddress || {}).map(
    ([key, listAddress]) =>
      new AddressLookupTableAccount({
        key: new PublicKey(key),
        state: {
          deactivationSlot: BigInt("18446744073709551615"), // still active
          lastExtendedSlot: 0,
          lastExtendedSlotStartIndex: 0,
          addresses: listAddress.map((address) => new PublicKey(address)),
        },
      }),
  );

const getSwapSteps = (
  build: IJupiterBuild,
  wallet: PublicKey,
  feeLamports: string,
): TransactionInstruction[] => {
  const listStep = [
    ...build.setupInstructions,
    build.swapInstruction,
    ...(build.cleanupInstruction ? [build.cleanupInstruction] : []),
    ...build.otherInstructions,
  ].map(toInstruction);

  // the last step, so a wallet that sells for SOL can pay the fee with that SOL
  if (Number(feeLamports) > 0) {
    listStep.push(
      SystemProgram.transfer({
        fromPubkey: wallet,
        toPubkey: new PublicKey(PLATFORM_SOL_WALLET),
        lamports: BigInt(feeLamports),
      }),
    );
  }
  return listStep;
};

const getComputeUnitPrice = (
  build: IJupiterBuild,
  computeUnit: number,
  maxPriorityFee: number,
): number => {
  const maxLamports = maxPriorityFee || DEFAULT_MAX_PRIORITY_FEE;
  const maxPrice = Math.floor(
    (maxLamports * MICRO_LAMPORT_PER_LAMPORT) / computeUnit,
  );
  const suggestedPrice = build.computeBudgetInstructions
    .map((instruction) => Buffer.from(instruction.data, "base64"))
    .find((data) => data[0] === COMPUTE_UNIT_PRICE_TYPE)
    ?.readBigUInt64LE(1);
  return suggestedPrice === undefined
    ? maxPrice
    : Math.min(Number(suggestedPrice), maxPrice);
};

const getSimulationError = (err: any, listLog: string[]): Error => {
  const isNotEnoughSol = listLog.some((log) =>
    log.includes("insufficient lamports"),
  );
  return Error(
    isNotEnoughSol
      ? "Simulation failed: not enough SOL in the wallet for this swap and its fees"
      : `Simulation failed: ${JSON.stringify(err)}`,
  );
};

export const buildJupiterTransaction = async ({
  connection,
  build,
  wallet,
  feeLamports,
  maxPriorityFee,
}: IBuildTransactionInput): Promise<VersionedTransaction> => {
  const listLookupTable = getLookupTables(build);
  const listSwapStep = getSwapSteps(build, wallet, feeLamports);
  const createTransaction = (computeUnit: number): VersionedTransaction => {
    const message = new TransactionMessage({
      payerKey: wallet,
      recentBlockhash: bs58.encode(
        Uint8Array.from(build.blockhashWithMetadata.blockhash),
      ),
      instructions: [
        ComputeBudgetProgram.setComputeUnitLimit({ units: computeUnit }),
        ComputeBudgetProgram.setComputeUnitPrice({
          microLamports: getComputeUnitPrice(
            build,
            computeUnit,
            maxPriorityFee,
          ),
        }),
        ...listSwapStep,
      ],
    }).compileToV0Message(listLookupTable);
    return new VersionedTransaction(message);
  };

  const { value: simulation } = await connection.simulateTransaction(
    createTransaction(MAX_COMPUTE_UNIT),
    { replaceRecentBlockhash: true, commitment: "confirmed" },
  );
  if (simulation.err) {
    throw getSimulationError(simulation.err, simulation.logs || []);
  }

  const computeUnit = simulation.unitsConsumed
    ? Math.ceil(simulation.unitsConsumed * COMPUTE_UNIT_BUFFER)
    : MAX_COMPUTE_UNIT;
  return createTransaction(Math.min(computeUnit, MAX_COMPUTE_UNIT));
};
