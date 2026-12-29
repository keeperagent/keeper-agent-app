import { IWalletActivity } from "@/electron/type";

export type ITokenBalance = {
  tokenAddress: string;
  symbol: string;
  logo?: string;
  amount: string;
  usdValue: number;
};

export type IWalletBalance = {
  walletLabel: string; // example: "3 wallets"
  totalUsdValue: number;
  listToken: ITokenBalance[]; // the tokens with the biggest value
  otherToken: { count: number; usdValue: number }; // all tokens that are not in the list
};

export type ISidePanelData = {
  walletKey: string; // tells which wallets the trades belong to
  listTrade: IWalletActivity[];
  balance: IWalletBalance | null;
};
