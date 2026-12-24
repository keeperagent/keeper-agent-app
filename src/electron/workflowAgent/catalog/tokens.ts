// Token symbol → address
import {
  EVM_CHAIN_ID,
  getEvmChainKeyFromChainId,
  KYBERSWAP_CHAIN_KEY,
  mapEvmStableCoinAddress,
  SOL_MINT_ADDRESS,
  USDC_MINT_ADDRESS_ON_SOLANA,
  USDT_MINT_ADDRESS_ON_SOLANA,
  type EvmStableCoinSymbol,
} from "@/electron/constant";
import { CatalogChain } from "./types";

export type TokenChain = CatalogChain.SOLANA | CatalogChain.SUI | number; // number = EVM chain id

export type Token = {
  address: string;
  isNative?: boolean;
};

const WETH_ON_ETHEREUM = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2";
const WETH_ON_BASE = "0x4200000000000000000000000000000000000006";
const WETH_ON_OPTIMISM = "0x4200000000000000000000000000000000000006";
const WETH_ON_ARBITRUM = "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1";
const WBNB = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c";
const WPOL = "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270";

const KNOWN_TOKENS: Partial<Record<TokenChain, Record<string, Token>>> = {
  [EVM_CHAIN_ID[KYBERSWAP_CHAIN_KEY.ETHEREUM]]: {
    ETH: { address: WETH_ON_ETHEREUM, isNative: true },
    WETH: { address: WETH_ON_ETHEREUM },
    WBTC: { address: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599" },
  },
  [EVM_CHAIN_ID[KYBERSWAP_CHAIN_KEY.BASE]]: {
    ETH: { address: WETH_ON_BASE, isNative: true },
    WETH: { address: WETH_ON_BASE },
  },
  [EVM_CHAIN_ID[KYBERSWAP_CHAIN_KEY.OPTIMISM]]: {
    ETH: { address: WETH_ON_OPTIMISM, isNative: true },
    WETH: { address: WETH_ON_OPTIMISM },
  },
  [EVM_CHAIN_ID[KYBERSWAP_CHAIN_KEY.ARBITRUM]]: {
    ETH: { address: WETH_ON_ARBITRUM, isNative: true },
    WETH: { address: WETH_ON_ARBITRUM },
  },
  [EVM_CHAIN_ID[KYBERSWAP_CHAIN_KEY.BSC]]: {
    BNB: { address: WBNB, isNative: true },
    WBNB: { address: WBNB },
  },
  [EVM_CHAIN_ID[KYBERSWAP_CHAIN_KEY.POLYGON]]: {
    POL: { address: WPOL, isNative: true },
    WPOL: { address: WPOL },
  },
  [CatalogChain.SOLANA]: {
    SOL: { address: SOL_MINT_ADDRESS, isNative: true },
    WSOL: { address: SOL_MINT_ADDRESS },
    USDC: { address: USDC_MINT_ADDRESS_ON_SOLANA },
    USDT: { address: USDT_MINT_ADDRESS_ON_SOLANA },
  },
  [CatalogChain.SUI]: {
    SUI: { address: "0x2::sui::SUI", isNative: true },
    USDC: {
      address:
        "0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC",
    },
  },
};

const findStableCoin = (chain: TokenChain, symbol: string): Token | null => {
  const chainKey = getEvmChainKeyFromChainId(Number(chain));
  if (!chainKey || chainKey === KYBERSWAP_CHAIN_KEY.ZKSYNC) {
    return null;
  }
  const address =
    mapEvmStableCoinAddress[chainKey]?.[symbol as EvmStableCoinSymbol];
  return address ? { address } : null;
};

// Tells a token symbol from an address: a symbol has 2 to 10 letters or digits
// and starts with a letter.
//   "USDC", "WETH" → symbol
//   "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48" → address
const SYMBOL_PATTERN = /^[A-Za-z][A-Za-z0-9.]{1,9}$/;

// "USDC" → its address on this chain; an address stays as it is.
// null when the symbol is not known: the user must give the address
export const findToken = (chain: TokenChain, value: unknown): Token | null => {
  const text = String(value || "").trim();
  if (!text) {
    return null;
  }
  if (!SYMBOL_PATTERN.test(text)) {
    return { address: text };
  }
  const symbol = text.toUpperCase();
  return KNOWN_TOKENS[chain]?.[symbol] || findStableCoin(chain, symbol);
};
