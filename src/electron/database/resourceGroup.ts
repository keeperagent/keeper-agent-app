import { Op, Sequelize } from "sequelize";
import _ from "lodash";
import { resourceDB } from "./resource";
import {
  ProfileGroupModel,
  Profile_Resource,
  Profile_ResourceGroup,
  ResourceGroupModel,
  ResourceModel,
} from "./index";
import {
  IResourceGroup,
  IResourceStats,
  IGetListResponse,
  ISorter,
} from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { NUMBER_OF_COLUMN, SORT_ORDER } from "@/electron/constant";
import { formatResourceGroup } from "../service/formatData";

type IGroupColumn = { name: string; groupName: string; isEncrypted: boolean };

const getListColumn = (group: any): IGroupColumn[] =>
  _.range(1, NUMBER_OF_COLUMN + 1)
    .map((index) => ({
      name: group[`col${index}Label`] || group[`col${index}Variable`] || "",
      groupName: group.name || "",
      isEncrypted: Boolean(group[`col${index}IsEncrypt`]),
    }))
    .filter((column) => column.name);

class ResourceGroupDB {
  async totalData(): Promise<[number | null, Error | null]> {
    try {
      return [await ResourceGroupModel.count(), null];
    } catch (err: any) {
      return [null, err];
    }
  }

  // counts only, the resource values are never read
  async getResourceStats(): Promise<[IResourceStats | null, Error | null]> {
    try {
      const listGroup: any[] = await ResourceGroupModel.findAll({ raw: true });
      const listCount: any[] = await ResourceModel.findAll({
        attributes: [
          "groupId",
          [Sequelize.fn("COUNT", Sequelize.col("id")), "total"],
        ],
        group: ["groupId"],
        raw: true,
      });
      const listUsedGroup: any[] = await Profile_ResourceGroup.findAll({
        attributes: ["resourceGroupId"],
        raw: true,
      });

      // one row for each resource that a profile uses
      const listAssigned: any[] = await Profile_Resource.findAll({
        attributes: [
          "resourceId",
          [Sequelize.fn("COUNT", Sequelize.col("profileId")), "total"],
        ],
        group: ["resourceId"],
        raw: true,
      });

      const listUsedGroupId = _.map(listUsedGroup, "resourceGroupId");
      const listProfileTotal = listAssigned.map((row) => Number(row.total));
      const listColumn = listGroup.flatMap(getListColumn);
      const listEncrypted = listColumn.filter((column) => column.isEncrypted);

      return [
        {
          listGroup: listGroup.map((group) => ({
            id: group.id,
            name: group.name || "",
            total: Number(_.find(listCount, { groupId: group.id })?.total || 0),
          })),
          unusedGroup: listGroup.filter(
            (group) => !listUsedGroupId.includes(group.id),
          ).length,
          assignedResource: listAssigned.length,
          sharedResource: listProfileTotal.filter((total) => total > 1).length,
          maxProfilePerResource: _.max(listProfileTotal) || 0,
          totalColumn: listColumn.length,
          listEncryptedColumn: listEncrypted.map((column) =>
            _.pick(column, ["name", "groupName"]),
          ),
        },
        null,
      ];
    } catch (err: any) {
      logEveryWhere({ message: `getResourceStats() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getListResourceGroup(
    page: number,
    pageSize: number,
    searchText?: string,
    sortField?: ISorter,
  ): Promise<[IGetListResponse<IResourceGroup> | null, Error | null]> {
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

      const sortOrder = sortField?.order === SORT_ORDER.DESC ? "DESC" : "ASC";
      const totalDataAwait = ResourceGroupModel.count({ where: condition });
      const listDataAwait = ResourceGroupModel.findAll({
        order: [
          sortField?.field === "name" ? ["name", sortOrder] : [],
          sortField?.field === "updateAt" ? ["updateAt", sortOrder] : [],
          sortField?.field === "createAt" ? ["createAt", sortOrder] : [],
        ].filter((pair: string[]) => pair?.length > 0) as any[],
        limit: pageSize,
        offset: (page - 1) * pageSize,
        where: condition,
        include: [{ model: ProfileGroupModel, required: false }],
        raw: false,
      });

      // run in parallel
      let [totalData, listData]: any = await Promise.all([
        totalDataAwait,
        listDataAwait,
      ]);

      const listGroupId: number[] =
        listData?.map((group: IResourceGroup) => group?.id) || [];
      const [listCount] = await resourceDB.countTotalResource(listGroupId);
      listData = listData?.map((data: any) => {
        data = formatResourceGroup(data);
        const countItem = _.find(listCount, {
          groupId: data?.id,
        });
        return { ...data, totalResource: countItem?.count };
      });

      const totalPage = Math.ceil(totalData / Number(pageSize));
      return [{ data: listData, totalData, page, pageSize, totalPage }, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getListResourceGroup() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async getListResourceGroupById(
    listID: number[],
  ): Promise<[IResourceGroup[], Error | null]> {
    try {
      let listData: any = await ResourceGroupModel.findAll({
        where: { id: { [Op.in]: listID } },
      });

      const listGroupId: number[] =
        listData?.map((group: IResourceGroup) => group?.id) || [];
      const [listCount] = await resourceDB.countTotalResource(listGroupId);
      listData = listData?.map((data: any) => {
        const countItem = _.find(listCount, {
          groupId: data?.id,
        });
        return { ...data, totalResource: countItem?.count };
      });

      return [listData, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getListResourceGroupById() error: ${err?.message}`,
      });
      return [[], err];
    }
  }

  async getOneResourceGroup(
    id: number,
  ): Promise<[IResourceGroup | null, Error | null]> {
    try {
      const data = await ResourceGroupModel.findOne({
        where: { id },
        raw: false,
      });
      if (!data) {
        return [null, null];
      }
      return [data.toJSON(), null];
    } catch (err: any) {
      logEveryWhere({
        message: `getOneResourceGroup() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async createResourceGroup(
    group: IResourceGroup,
  ): Promise<[IResourceGroup | null, Error | null]> {
    try {
      const data = await ResourceGroupModel.create(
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
        message: `createResourceGroup() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async updateResourceGroup(
    group: IResourceGroup,
  ): Promise<[IResourceGroup | null, Error | null]> {
    try {
      await ResourceGroupModel.update(
        _.omit({ ...group, updateAt: new Date().getTime() }, ["id"]),
        {
          where: { id: group?.id },
        },
      );

      return this.getOneResourceGroup(group?.id!);
    } catch (err: any) {
      logEveryWhere({
        message: `updateResourceGroup() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async deleteResourceGroup(
    listGroupId: number[],
  ): Promise<[number | null, Error | null]> {
    try {
      const data = await ResourceGroupModel.destroy({
        where: { id: listGroupId },
      });
      return [data, null];
    } catch (err: any) {
      logEveryWhere({
        message: `deleteResourceGroup() error: ${err?.message}`,
      });
      return [null, err];
    }
  }
}

const resourceGroupDB = new ResourceGroupDB();
export { resourceGroupDB };
