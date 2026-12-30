import { Op, Sequelize } from "sequelize";
import _ from "lodash";
import { WalletActivityModel } from "./index";
import {
  IWalletActivity,
  IGetListResponse,
  IWalletActivityStats,
} from "@/electron/type";
import {
  WALLET_ACTIVITY_ACTION_TYPE,
  WALLET_ACTIVITY_SOURCE,
} from "@/electron/constant";
import { logEveryWhere } from "@/electron/service/util";

class WalletActivityDB {
  async getListWalletActivity(
    page: number,
    pageSize: number,
    walletAddress?: string,
    walletGroupId?: number,
    searchText?: string,
  ): Promise<[IGetListResponse<IWalletActivity> | null, Error | null]> {
    try {
      const condition = {
        [Op.and]: [
          walletAddress ? { walletAddress } : {},
          walletGroupId ? { walletGroupId } : {},
          searchText
            ? {
                [Op.or]: [
                  { walletAddress: { [Op.like]: `%${searchText}%` } },
                  { txHash: { [Op.like]: `%${searchText}%` } },
                  { token0Symbol: { [Op.like]: `%${searchText}%` } },
                  { token1Symbol: { [Op.like]: `%${searchText}%` } },
                ],
              }
            : {},
        ],
      };

      const totalDataAwait = WalletActivityModel.count({ where: condition });
      const listDataAwait = WalletActivityModel.findAll({
        order: [["createAt", "DESC"]],
        limit: pageSize,
        offset: (page - 1) * pageSize,
        where: condition,
        raw: true,
      });

      const [totalData, listData]: any = await Promise.all([
        totalDataAwait,
        listDataAwait,
      ]);

      const totalPage = Math.ceil(totalData / Number(pageSize));

      return [{ data: listData, totalData, page, pageSize, totalPage }, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getListWalletActivity() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  // the newest swaps made by an agent with these wallets
  async getListAgentTrade(
    listWalletId: number[],
    limit: number,
  ): Promise<[IWalletActivity[] | null, Error | null]> {
    try {
      const listTrade: any[] = await WalletActivityModel.findAll({
        order: [["createAt", "DESC"]],
        limit,
        where: {
          walletId: { [Op.in]: listWalletId },
          source: WALLET_ACTIVITY_SOURCE.AGENT,
          actionType: WALLET_ACTIVITY_ACTION_TYPE.SWAP,
        },
        raw: true,
      });
      return [listTrade, null];
    } catch (err: any) {
      logEveryWhere({ message: `getListAgentTrade() error: ${err?.message}` });
      return [null, err];
    }
  }

  // the last tokens these wallets swapped or sent, the newest first
  async getListTradedToken(
    listWalletId: number[],
    chain: string,
    limit: number,
  ): Promise<[string[] | null, Error | null]> {
    try {
      const getListToken = (column: string): Promise<any[]> =>
        WalletActivityModel.findAll({
          attributes: [
            [Sequelize.col(column), "address"],
            [Sequelize.fn("MAX", Sequelize.col("createAt")), "lastTime"],
          ],
          where: {
            walletId: { [Op.in]: listWalletId },
            chain,
            [column]: { [Op.notIn]: [""] },
          },
          group: [column],
          order: [[Sequelize.literal("lastTime"), "DESC"]],
          limit,
          raw: true,
        });
      const [listToken0, listToken1] = await Promise.all([
        getListToken("token0Address"),
        getListToken("token1Address"),
      ]);
      const listToken = _.orderBy(
        [...listToken0, ...listToken1],
        ["lastTime"],
        ["desc"],
      );
      const listAddress = _.uniq(listToken.map((token) => token.address));
      return [listAddress.slice(0, limit), null];
    } catch (err: any) {
      logEveryWhere({
        message: `getListTradedToken() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async getTokenActivityForWallet(
    walletAddress: string,
    chain: string,
    tokenAddress: string,
  ): Promise<[IWalletActivity[] | null, Error | null]> {
    try {
      const listData = await WalletActivityModel.findAll({
        order: [["createAt", "DESC"]],
        limit: 100,
        where: {
          [Op.and]: [
            { walletAddress },
            { chain },
            {
              [Op.or]: [
                { token0Address: tokenAddress },
                { token1Address: tokenAddress },
              ],
            },
          ],
        },
        raw: true,
      });

      return [(listData as unknown as IWalletActivity[]).reverse(), null];
    } catch (err: any) {
      logEveryWhere({
        message: `getTokenActivityForWallet() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  // activity of the last 30 days
  async getWalletActivityStats(): Promise<
    [IWalletActivityStats | null, Error | null]
  > {
    try {
      const today = new Date();
      const getDayStart = (daysAgo: number) =>
        new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate() - daysAgo,
        ).getTime();

      const listRow: any[] = await WalletActivityModel.findAll({
        where: { createAt: { [Op.gte]: getDayStart(29) } },
        attributes: [
          "actionType",
          "walletAddress",
          "token0UsdValue",
          "createAt",
        ],
        raw: true,
      });

      const listDay = _.range(29, -1, -1).map((daysAgo) => ({
        date: getDayStart(daysAgo),
        total: 0,
        volume: 0,
      }));
      const setAddress = new Set<string>();
      let totalSwap = 0;
      let totalTransfer = 0;
      let volume = 0;
      let volumeSwap = 0;
      let volumeTransfer = 0;

      listRow.forEach((row) => {
        const day = _.findLast(listDay, (item) => row.createAt >= item.date);
        if (!day) {
          return;
        }
        day.total += 1;
        setAddress.add(row.walletAddress);
        // a token without a price has no value and adds nothing
        const usdValue = Number(row.token0UsdValue) || 0;
        volume += usdValue;
        day.volume += usdValue;
        if (row.actionType === WALLET_ACTIVITY_ACTION_TYPE.SWAP) {
          totalSwap += 1;
          volumeSwap += usdValue;
        } else if (row.actionType === WALLET_ACTIVITY_ACTION_TYPE.TRANSFER) {
          totalTransfer += 1;
          volumeTransfer += usdValue;
        }
      });

      return [
        {
          listDay,
          totalSwap,
          totalTransfer,
          volume,
          volumeSwap,
          volumeTransfer,
          activeWallet: setAddress.size,
        },
        null,
      ];
    } catch (err: any) {
      logEveryWhere({
        message: `getWalletActivityStats() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async createWalletActivity(
    data: IWalletActivity,
  ): Promise<[IWalletActivity | null, Error | null]> {
    try {
      const activity = await WalletActivityModel.create(
        {
          ...data,
          createAt: new Date().getTime(),
          updateAt: new Date().getTime(),
        },
        { raw: false },
      );

      return [activity?.toJSON(), null];
    } catch (err: any) {
      logEveryWhere({
        message: `createWalletActivity() error: ${err?.message}`,
      });
      return [null, err];
    }
  }
}

const walletActivityDB = new WalletActivityDB();
export { walletActivityDB };
