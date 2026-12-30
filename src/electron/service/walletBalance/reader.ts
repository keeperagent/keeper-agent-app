import {
  EVM_CHAIN_ID,
  MAP_CHAIN_KEY_TO_NATIVE_SYMBOL,
} from "@/electron/constant";
import { ITokenInfo } from "@/electron/type";
import { NATIVE_TOKEN_ADDRESS, SOLANA_CHAIN_KEY } from "./config";
import { createEvmReader } from "./evmReader";
import { createSolanaReader } from "./solanaReader";
import { IBalanceReader } from "./type";

export const getChainId = (chainKey: string): string =>
  chainKey === SOLANA_CHAIN_KEY
    ? SOLANA_CHAIN_KEY
    : String(EVM_CHAIN_ID[chainKey]);

export const createReader = (
  chainKey: string,
  listEndpoint: string[],
): IBalanceReader =>
  chainKey === SOLANA_CHAIN_KEY
    ? createSolanaReader(listEndpoint)
    : createEvmReader(chainKey, getChainId(chainKey), listEndpoint);

export const createNativeToken = (chainKey: string): ITokenInfo => ({
  chainId: getChainId(chainKey),
  address: NATIVE_TOKEN_ADDRESS,
  isToken: true,
  symbol: MAP_CHAIN_KEY_TO_NATIVE_SYMBOL[chainKey],
  decimals: chainKey === SOLANA_CHAIN_KEY ? 9 : 18,
});
