import { IWalletActivity, IWalletBalance } from "@/electron/type";

export type ISidePanelData = {
  walletKey: string; // tells which wallets the trades belong to
  listTrade: IWalletActivity[];
  balanceKey: string;
  balance: IWalletBalance | null;
  onReloadBalance: () => void;
  onLoadAllBalance: () => void;
};
