import { ITokenInfo } from "@/electron/type";

export type IBalanceItem = {
  walletAddress: string;
  token: ITokenInfo;
};

export type IBalanceReader = {
  isValidAddress: (address: string) => boolean;
  readTokenInfo: (listAddress: string[]) => Promise<ITokenInfo[]>;
  readBalance: (listItem: IBalanceItem[]) => Promise<(bigint | null)[]>;
  batchSize: number;
};
