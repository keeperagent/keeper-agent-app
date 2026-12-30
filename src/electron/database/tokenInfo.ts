import { Op } from "sequelize";
import { ITokenInfo } from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { TokenInfoModel } from "./index";

const ONE_DAY = 24 * 60 * 60 * 1000;

class TokenInfoDB {
  async getListTokenInfo(
    chainId: string,
    listAddress: string[],
  ): Promise<[ITokenInfo[] | null, Error | null]> {
    try {
      const listData: any[] = await TokenInfoModel.findAll({
        where: { chainId, address: { [Op.in]: listAddress } },
        raw: true,
      });
      const listTokenInfo = listData.map((tokenInfo) => ({
        ...tokenInfo,
        isToken: Boolean(tokenInfo.isToken),
      }));
      return [listTokenInfo, null];
    } catch (err: any) {
      logEveryWhere({ message: `getListTokenInfo() error: ${err?.message}` });
      return [null, err];
    }
  }

  async createBulkTokenInfo(listTokenInfo: ITokenInfo[]): Promise<void> {
    try {
      const now = new Date().getTime();
      await TokenInfoModel.bulkCreate(
        listTokenInfo.map((tokenInfo) => ({
          ...tokenInfo,
          lastUsedAt: now,
          createAt: now,
          updateAt: now,
        })),
        { ignoreDuplicates: true },
      );
    } catch (err: any) {
      logEveryWhere({
        message: `createBulkTokenInfo() error: ${err?.message}`,
      });
    }
  }

  // writes at most once a day for each token
  async updateLastUsed(chainId: string, listAddress: string[]): Promise<void> {
    try {
      const now = new Date().getTime();
      await TokenInfoModel.update(
        { lastUsedAt: now },
        {
          where: {
            chainId,
            address: { [Op.in]: listAddress },
            lastUsedAt: { [Op.lt]: now - ONE_DAY },
          },
        },
      );
    } catch (err: any) {
      logEveryWhere({ message: `updateLastUsed() error: ${err?.message}` });
    }
  }

  // the addresses saved as "not a token" are asked again the next time
  async deleteNotToken(): Promise<void> {
    try {
      await TokenInfoModel.destroy({ where: { isToken: false } });
    } catch (err: any) {
      logEveryWhere({ message: `deleteNotToken() error: ${err?.message}` });
    }
  }

  async deleteUnusedSince(timestamp: number): Promise<void> {
    try {
      await TokenInfoModel.destroy({
        where: { lastUsedAt: { [Op.lt]: timestamp } },
      });
    } catch (err: any) {
      logEveryWhere({ message: `deleteUnusedSince() error: ${err?.message}` });
    }
  }
}

const tokenInfoDB = new TokenInfoDB();
export { tokenInfoDB };
