// list_wallet_extensions
import { EXTENSION } from "@/electron/constant";
import { WalletName, type CatalogChain } from "../catalog/types";

export type WalletExtensionInfo = {
  key: WalletName;
  name: string;
  chains: CatalogChain[];
  installed: boolean;
};

// catalog key -> the app's EXTENSION key, name and chains
export const WALLET_EXTENSIONS: {
  key: WalletName;
  extension: string;
  name: string;
  chains: CatalogChain[];
}[] = [
  {
    key: WalletName.METAMASK,
    extension: EXTENSION.METAMASK,
    name: "MetaMask",
    chains: ["EVM"],
  },
  {
    key: WalletName.RABBY,
    extension: EXTENSION.RABBY_WALLET,
    name: "Rabby",
    chains: ["EVM"],
  },
  {
    key: WalletName.PHANTOM,
    extension: EXTENSION.PHANTOM_WALLET,
    name: "Phantom",
    chains: ["SOLANA"],
  },
  {
    key: WalletName.MARTIAN,
    extension: EXTENSION.MARTIAN_WALLET,
    name: "Martian",
    chains: ["APTOS", "SUI"],
  },
];

export const buildWalletList = (
  installedExtensions: string[],
): WalletExtensionInfo[] =>
  WALLET_EXTENSIONS.map((wallet) => ({
    key: wallet.key,
    name: wallet.name,
    chains: wallet.chains,
    installed: installedExtensions.includes(wallet.extension),
  }));

export const listInstalledWalletKeys = (
  installedExtensions: string[],
): WalletName[] =>
  buildWalletList(installedExtensions)
    .filter((wallet) => wallet.installed)
    .map((wallet) => wallet.key);
