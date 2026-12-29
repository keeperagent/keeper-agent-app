import { Op } from "sequelize";
import _ from "lodash";
import { staticProxyDB } from "./staticProxy";
import {
  CampaignModel,
  StaticProxyGroupModel,
  StaticProxyModel,
} from "./index";
import {
  ICampaign,
  IStaticProxyGroup,
  IGetListResponse,
} from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";

class StaticProxyGroupDB {
  async totalData(): Promise<[number | null, Error | null]> {
    try {
      return [await StaticProxyGroupModel.count(), null];
    } catch (err: any) {
      return [null, err];
    }
  }

  async getListStaticProxyGroup(
    page: number,
    pageSize: number,
    searchText?: string,
  ): Promise<[IGetListResponse<IStaticProxyGroup> | null, Error | null]> {
    try {
      const condition = {
        [Op.and]: searchText
          ? {
              [Op.or]: [
                { name: { [Op.like]: `%${searchText}%` } },
                { note: { [Op.like]: `%${searchText}%` } },
              ],
            }
          : {},
      };
      const totalDataAwait = StaticProxyGroupModel.count({ where: condition });
      const listDataAwait = StaticProxyGroupModel.findAll({
        order: [["updateAt", "DESC"]],
        limit: pageSize,
        offset: (page - 1) * pageSize,
        where: condition,
        raw: true,
      });

      // run in parallel
      let [totalData, listData]: any = await Promise.all([
        totalDataAwait,
        listDataAwait,
      ]);

      listData = await this.addGroupUsage(listData || []);

      const totalPage = Math.ceil(totalData / Number(pageSize));
      return [{ data: listData, totalData, page, pageSize, totalPage }, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getListStaticProxyGroup() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  // adds the number of proxies and the campaigns that use each group
  private addGroupUsage = async (
    listGroup: IStaticProxyGroup[],
  ): Promise<IStaticProxyGroup[]> => {
    const listGroupId = listGroup.map((group) => group.id!);
    const [[listCount], listCampaign] = await Promise.all([
      staticProxyDB.countTotalStaticProxy(listGroupId),
      this.getListCampaignInGroup(listGroupId),
    ]);
    const mapCampaign = _.groupBy(listCampaign, "proxyGroupId");

    return listGroup.map((group) => ({
      ...group,
      totalProxyIp: _.find(listCount, { groupId: group.id })?.count || 0,
      listCampaign: mapCampaign[group.id!] || [],
    }));
  };

  // a campaign with "use proxy" off can still have an old group id, it is not counted
  getListCampaignInGroup = async (
    listGroupId: number[],
  ): Promise<ICampaign[]> => {
    const listCampaign: any[] = await CampaignModel.findAll({
      attributes: ["id", "name", "createAt", "proxyGroupId"],
      where: { proxyGroupId: { [Op.in]: listGroupId }, isUseProxy: true },
      raw: true,
    });
    return listCampaign;
  };

  // Campaigns that stop a group from being deleted
  getListCampaignBlockDelete = async (
    listGroupId: number[],
  ): Promise<ICampaign[]> => {
    const listProxyId = await this.getListProxyId(listGroupId);
    const [listByGroup, listByProxy] = await Promise.all([
      this.getListCampaignInGroup(listGroupId),
      staticProxyDB.getListCampaignByProxy(listProxyId),
    ]);
    return _.uniqBy([...listByGroup, ...listByProxy], "id");
  };

  private getListProxyId = async (listGroupId: number[]): Promise<number[]> => {
    const listProxy: any[] = await StaticProxyModel.findAll({
      attributes: ["id"],
      where: { groupId: { [Op.in]: listGroupId } },
      raw: true,
    });
    return listProxy.map((proxy) => proxy.id);
  };

  /**
   * Campaigns with "use proxy" off let go of the group and its proxies.
   * Without it, the database deletes them together with the group.
   */
  releaseGroup = async (listGroupId: number[]): Promise<void> => {
    const listProxyId = await this.getListProxyId(listGroupId);
    await staticProxyDB.releaseProxy(listProxyId);
    await CampaignModel.update(
      { proxyGroupId: null },
      { where: { proxyGroupId: { [Op.in]: listGroupId } } },
    );
  };

  async getOneStaticProxyGroup(
    id: number,
  ): Promise<[IStaticProxyGroup | null, Error | null]> {
    try {
      const data = await StaticProxyGroupModel.findOne({
        where: { id },
        raw: false,
      });
      if (!data) {
        return [null, null];
      }
      const [group] = await this.addGroupUsage([data.toJSON()]);
      return [group, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getOneStaticProxyGroup() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async createStaticProxyGroup(
    group: IStaticProxyGroup,
  ): Promise<[IStaticProxyGroup | null, Error | null]> {
    try {
      const data = await StaticProxyGroupModel.create(
        {
          ...group,
          createAt: new Date().getTime(),
          updateAt: new Date().getTime(),
        },
        { raw: false },
      );
      return [data?.toJSON(), null];
    } catch (err: any) {
      logEveryWhere({
        message: `createStaticProxyGroup() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async updateStaticProxyGroup(
    group: IStaticProxyGroup,
  ): Promise<[IStaticProxyGroup | null, Error | null]> {
    try {
      await StaticProxyGroupModel.update(
        _.omit({ ...group, updateAt: new Date().getTime() }, ["id"]),
        {
          where: { id: group?.id },
        },
      );

      return this.getOneStaticProxyGroup(group?.id!);
    } catch (err: any) {
      logEveryWhere({
        message: `updateStaticProxyGroup() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async deleteStaticProxyGroup(
    listID: number[],
  ): Promise<[number | null, Error | null]> {
    try {
      const data = await StaticProxyGroupModel.destroy({
        where: { id: listID },
      });
      return [data, null];
    } catch (err: any) {
      logEveryWhere({
        message: `deleteStaticProxyGroup() error: ${err?.message}`,
      });
      return [null, err];
    }
  }
}

const staticProxyGroupDB = new StaticProxyGroupDB();
export { staticProxyGroupDB };
