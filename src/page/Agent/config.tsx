import solImg from "@/asset/chain/sol.svg";
import ethImg from "@/asset/chain/eth.png";
import arbitrumImg from "@/asset/chain/arbitrum.png";
import optimismImg from "@/asset/chain/optimism.png";
import baseImg from "@/asset/chain/base.png";
import zksyncImg from "@/asset/chain/zksync.png";
import polygonImg from "@/asset/chain/polygon.webp";
import bnbImg from "@/asset/chain/bnb.png";
import avaxImg from "@/asset/chain/avax.png";
import berachainImg from "@/asset/chain/berachain.png";
import lineaImg from "@/asset/chain/linea.png";
import sonicImg from "@/asset/chain/sonic.png";
import unichainImg from "@/asset/chain/unichain.png";
import hyperevmImg from "@/asset/chain/hyperevm.svg";
import monadImg from "@/asset/chain/monad.svg";
import robinhoodImg from "@/asset/chain/robinhood.png";
import { CHAIN_TYPE, KYBERSWAP_CHAIN_KEY } from "@/electron/constant";
import { INodeEndpointGroup } from "@/electron/type";

export type IChainDetail = {
  chainName: string;
  logo: string;
  dexscreenerKey: string;
  kyberwapKey: string;
  chainId: number;
  isEvm: boolean;
  isSolana: boolean;
};

export const listChainConfig: IChainDetail[] = [
  {
    chainName: "Solana",
    logo: solImg,
    dexscreenerKey: "solana",
    kyberwapKey: "",
    chainId: 0,
    isEvm: false,
    isSolana: true,
  },
  {
    chainName: "Ethereum",
    logo: ethImg,
    dexscreenerKey: "ethereum",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.ETHEREUM,
    chainId: 1,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "Robinhood",
    logo: robinhoodImg,
    dexscreenerKey: "robinhood",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.ROBINHOOD,
    chainId: 4663,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "BNB",
    logo: bnbImg,
    dexscreenerKey: "bsc",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.BSC,
    chainId: 56,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "Base",
    logo: baseImg,
    dexscreenerKey: "base",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.BASE,
    chainId: 8453,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "Arbitrum",
    logo: arbitrumImg,
    dexscreenerKey: "arbitrum",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.ARBITRUM,
    chainId: 42161,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "Polygon",
    logo: polygonImg,
    dexscreenerKey: "polygon",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.POLYGON,
    chainId: 137,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "Optimism",
    logo: optimismImg,
    dexscreenerKey: "optimism",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.OPTIMISM,
    chainId: 10,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "Avalanche",
    logo: avaxImg,
    dexscreenerKey: "avalanche",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.AVALANCHE,
    chainId: 43114,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "ZkSync",
    logo: zksyncImg,
    dexscreenerKey: "zksync",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.ZKSYNC,
    chainId: 324,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "Linea",
    logo: lineaImg,
    dexscreenerKey: "linea",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.LINEA,
    chainId: 59144,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "Sonic",
    logo: sonicImg,
    dexscreenerKey: "sonic",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.SONIC,
    chainId: 146,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "Unichain",
    logo: unichainImg,
    dexscreenerKey: "unichain",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.UNICHAIN,
    chainId: 130,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "Berachain",
    logo: berachainImg,
    dexscreenerKey: "berachain",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.BERACHAIN,
    chainId: 80094,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "Monad",
    logo: monadImg,
    dexscreenerKey: "monad",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.MONAD,
    chainId: 143,
    isEvm: true,
    isSolana: false,
  },
  {
    chainName: "HyperEVM",
    logo: hyperevmImg,
    dexscreenerKey: "hyperevm",
    kyberwapKey: KYBERSWAP_CHAIN_KEY.HYPEREVM,
    chainId: 999,
    isEvm: true,
    isSolana: false,
  },
];

/**
 * Checks if a node endpoint group can be used for a chain.
 * A group with no chain ID can be used for every EVM chain.
 * Example: the group "BNB" (chain ID 56) can't be used for Ethereum (chain ID 1).
 */
export const isNodeGroupOfChain = (
  group: INodeEndpointGroup,
  chainConfig: IChainDetail | null,
): boolean => {
  if (!chainConfig?.isEvm) {
    return group.chainType === CHAIN_TYPE.SOLANA;
  }
  return (
    group.chainType === CHAIN_TYPE.EVM &&
    (!group.chainId || Number(group.chainId) === chainConfig.chainId)
  );
};

// example: "0x1234...abcd"
export const truncateAddress = (address: string): string => {
  if (!address || address.length <= 10) {
    return address;
  }
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
};

type IAgentStats = {
  subAgentsCount: number;
  toolsCount: number;
  skillsCount: number;
};

// example: [{ count: 8, label: "sub-agents" }, ...]
export const getListAgentStat = (
  agentStats: IAgentStats,
  translate: (key: string) => string,
): { count: number; label: string }[] => [
  {
    count: agentStats.subAgentsCount || 0,
    label: translate("agent.subAgents"),
  },
  { count: agentStats.toolsCount || 0, label: translate("agent.tools") },
  { count: agentStats.skillsCount || 0, label: translate("agent.skills") },
];

// example: "All wallets", "3 wallets", "1 wallet"
export const getWalletLabel = (
  isAllWallet: boolean,
  walletCount: number,
  translate: (key: string) => string,
): string => {
  if (isAllWallet) {
    return translate("agent.allWallet");
  }
  if (walletCount === 0) {
    return translate("agent.noWallet");
  }
  return walletCount === 1 ? "1 wallet" : `${walletCount} wallets`;
};
