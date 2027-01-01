import bs58 from "bs58";
import { Connection, PublicKey } from "@solana/web3.js";
import type { IJupiterBuild } from "@/electron/simulator/category/onchain/jupiter/transaction";
import { IDflowQuote, IDflowSwapInstructions } from "./client";

// DFlow only gives the table address, so the addresses inside are read from the chain
const getLookupTableAddresses = async (
  connection: Connection,
  listTableAddress: string[],
): Promise<Record<string, string[]>> => {
  const listEntry = await Promise.all(
    listTableAddress.map(async (tableAddress) => {
      const { value: lookupTable } = await connection.getAddressLookupTable(
        new PublicKey(tableAddress),
      );
      if (!lookupTable) {
        throw Error(`Address lookup table not found: ${tableAddress}`);
      }
      const listAddress = lookupTable.state.addresses.map((address) =>
        address.toBase58(),
      );
      return [tableAddress, listAddress] as const;
    }),
  );
  return Object.fromEntries(listEntry);
};

// Turns the DFlow response into the shape that buildJupiterTransaction reads
export const toSwapBuild = async (
  connection: Connection,
  quote: IDflowQuote,
  instructions: IDflowSwapInstructions,
): Promise<IJupiterBuild> => {
  const [cleanupInstruction, ...otherCleanupInstructions] =
    instructions.cleanupInstructions || [];
  const addressesByLookupTableAddress = await getLookupTableAddresses(
    connection,
    instructions.addressLookupTableAddresses || [],
  );

  return {
    outAmount: quote.outAmount,
    slippageBps: quote.slippageBps,
    priceImpactPct: quote.priceImpactPct,
    computeBudgetInstructions: instructions.computeBudgetInstructions || [],
    setupInstructions: instructions.setupInstructions || [],
    swapInstruction: instructions.swapInstruction,
    cleanupInstruction: cleanupInstruction || null,
    otherInstructions: [
      ...otherCleanupInstructions,
      ...(instructions.otherInstructions || []),
    ],
    addressesByLookupTableAddress,
    blockhashWithMetadata: {
      blockhash: Array.from(
        bs58.decode(instructions.blockhashWithMetadata.blockhash),
      ),
      lastValidBlockHeight:
        instructions.blockhashWithMetadata.lastValidBlockHeight,
    },
  };
};
