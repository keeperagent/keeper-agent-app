import { CHAIN_TYPE, TOKEN_TYPE } from "@/electron/constant";

type IChain = {
  tokenType: TOKEN_TYPE;
  tokenExample: string;
  feeLabel: string;
  feePlaceholder: string;
  feeTooltip?: string;
};

const MAP_CHAIN: Record<string, IChain> = {
  [CHAIN_TYPE.EVM]: {
    tokenType: TOKEN_TYPE.EVM_ERC20_TOKEN,
    tokenExample: "wallet.egAddressERC20Token",
    feeLabel: "workflow.gasPrice",
    feePlaceholder: "workflow.gasPricePlaceholder",
  },
  [CHAIN_TYPE.SOLANA]: {
    tokenType: TOKEN_TYPE.SOLANA_TOKEN,
    tokenExample: "wallet.egSolanaTokenAddress",
    feeLabel: "workflow.priorityFeeMicroLamport",
    feePlaceholder: "workflow.priorityFeePlaceholder",
    feeTooltip: "workflow.priorityFeeMicroLamportTooltip",
  },
  [CHAIN_TYPE.APTOS]: {
    tokenType: TOKEN_TYPE.APTOS_COIN,
    tokenExample: "wallet.egAptosCoinType",
    feeLabel: "workflow.gasPriceAptos",
    feePlaceholder: "workflow.gasPricePlaceholder",
  },
  [CHAIN_TYPE.SUI]: {
    tokenType: TOKEN_TYPE.SUI_COIN,
    tokenExample: "wallet.egSuiCoinType",
    feeLabel: "workflow.gasPriceMist",
    feePlaceholder: "workflow.gasPricePlaceholder",
  },
};

export const getChain = (chainType: string) =>
  MAP_CHAIN[chainType] || MAP_CHAIN[CHAIN_TYPE.EVM];

// Example: "0x1f98...f984". A variable like {{TO_ADDRESS}} stays as it is
export const shortenAddress = (address: string) => {
  if (address.length <= 16 || address.includes("{{")) {
    return address;
  }
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
};
