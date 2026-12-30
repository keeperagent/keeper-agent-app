import { tokenInfoDB } from "@/electron/database/tokenInfo";
import { ITokenInfo } from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { IBalanceReader } from "./type";

type ITokenInfoResult = {
  listToken: ITokenInfo[];
  isComplete: boolean; // false: the node did not answer, some tokens are missing
};

// from the database first, only new tokens are read from the chain
export const getListToken = async (
  chainId: string,
  listAddress: string[],
  reader: IBalanceReader,
): Promise<ITokenInfoResult> => {
  const [listSaved] = await tokenInfoDB.getListTokenInfo(chainId, listAddress);
  const listSavedInfo = listSaved || [];
  const setSavedAddress = new Set(listSavedInfo.map((info) => info.address));
  const listNewAddress = listAddress.filter(
    (address) => !setSavedAddress.has(address),
  );
  await tokenInfoDB.updateLastUsed(chainId, [...setSavedAddress]);

  let listNewInfo: ITokenInfo[] = [];
  let isComplete = true;
  if (listNewAddress.length > 0) {
    try {
      listNewInfo = await reader.readTokenInfo(listNewAddress);
      await tokenInfoDB.createBulkTokenInfo(listNewInfo);
    } catch (err: any) {
      isComplete = false;
      logEveryWhere({ message: `getListToken() error: ${err?.message}` });
    }
  }

  const listToken = [...listSavedInfo, ...listNewInfo].filter(
    (info) => info.isToken,
  );
  return { listToken, isComplete };
};
