import {
  KYBERSWAP_CHAIN_KEY,
  SOL_MINT_ADDRESS,
  USDC_MINT_ADDRESS_ON_SOLANA,
  USDT_MINT_ADDRESS_ON_SOLANA,
  EvmStableCoinSymbol,
  mapEvmStableCoinAddress,
} from "@/electron/constant";

export const SOLANA_CHAIN_KEY = "solana";

// the coin of the chain (SOL, ETH, BNB...) has no address, so it gets this one
export const NATIVE_TOKEN_ADDRESS = "native";

// the address of the same coin in the swaps of Kyberswap
export const EVM_NATIVE_ADDRESS = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";

// the token with the same price as the coin of the chain, example: WETH for ETH
const mapWrappedCoinAddress: Record<string, string> = {
  [SOLANA_CHAIN_KEY]: SOL_MINT_ADDRESS,
  [KYBERSWAP_CHAIN_KEY.ETHEREUM]: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
  [KYBERSWAP_CHAIN_KEY.BSC]: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
  [KYBERSWAP_CHAIN_KEY.POLYGON]: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270",
  [KYBERSWAP_CHAIN_KEY.ARBITRUM]: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
  [KYBERSWAP_CHAIN_KEY.OPTIMISM]: "0x4200000000000000000000000000000000000006",
  [KYBERSWAP_CHAIN_KEY.BASE]: "0x4200000000000000000000000000000000000006",
  [KYBERSWAP_CHAIN_KEY.UNICHAIN]: "0x4200000000000000000000000000000000000006",
  [KYBERSWAP_CHAIN_KEY.AVALANCHE]: "0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7",
  [KYBERSWAP_CHAIN_KEY.ZKSYNC]: "0x5AEa5775959fBC2557Cc8789bC1bf90A239D9a91",
  [KYBERSWAP_CHAIN_KEY.LINEA]: "0xe5D7C2a44FfDDf6b295A15c148167daaAf5Cf34f",
  [KYBERSWAP_CHAIN_KEY.SONIC]: "0x039e2fB66102314Ce7b64Ce5Ce3E5183bc94aD38",
  [KYBERSWAP_CHAIN_KEY.BERACHAIN]: "0x6969696969696969696969696969696969696969",
  [KYBERSWAP_CHAIN_KEY.MONAD]: "0x3bd359C1119dA7Da1D913D1C4D2B7c461115433A",
  [KYBERSWAP_CHAIN_KEY.HYPEREVM]: "0x5555555555555555555555555555555555555555",
  [KYBERSWAP_CHAIN_KEY.ROBINHOOD]: "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73",
};

const MULTICALL_ADDRESS = "0xcA11bde05977b3631167028862bE2a173976CA11";
const ZKSYNC_MULTICALL_ADDRESS = "0xf9cda624fbc7e059355ce98a31693d299facd963";

// addresses are lowercase on EVM chains, on Solana big and small letters are different
export const formatTokenAddress = (
  address: string,
  chainKey: string,
): string => (chainKey === SOLANA_CHAIN_KEY ? address : address.toLowerCase());

export const getWrappedCoinAddress = (chainKey: string): string =>
  formatTokenAddress(mapWrappedCoinAddress[chainKey] || "", chainKey);

export const getMulticallAddress = (chainKey: string): string =>
  chainKey === KYBERSWAP_CHAIN_KEY.ZKSYNC
    ? ZKSYNC_MULTICALL_ADDRESS
    : MULTICALL_ADDRESS;

// the tokens that are always counted, next to the coin of the chain
export const getListMainToken = (chainKey: string): string[] => {
  const mapStableCoin = mapEvmStableCoinAddress[chainKey] || {};
  const listStableCoin =
    chainKey === SOLANA_CHAIN_KEY
      ? [USDC_MINT_ADDRESS_ON_SOLANA, USDT_MINT_ADDRESS_ON_SOLANA]
      : [
          mapStableCoin[EvmStableCoinSymbol.USDC],
          mapStableCoin[EvmStableCoinSymbol.USDT],
          mapStableCoin[EvmStableCoinSymbol.USDG],
        ];

  return [getWrappedCoinAddress(chainKey), ...listStableCoin]
    .filter((address): address is string => Boolean(address))
    .map((address) => formatTokenAddress(address, chainKey));
};
