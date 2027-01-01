import _ from "lodash";
import { ICampaign, IResourceGroup, ColumnConfig } from "@/electron/type";
import { TrimText } from "@/component";
import EmptyText from "@/component/EmptyText";
import EncryptedText from "@/component/EncryptedText";
import { isEncryptedText } from "@/electron/encryptedText";
import {
  getCampaignAdditionalColumn,
  getResourceColumn,
} from "@/service/tableView";
import { getMoneyString } from "./util";

export type GroupColumnConfig = {
  title: string | null | undefined;
  width?: number;
  children: ColumnConfig[];
};
export const RESOURCE_COLUMN_WIDTH = 250;
export const PROFILE_COLUMN_WIDTH = 170;

const getResourceGroupColumn = (
  listResourceGroupId: number[],
  listResourceGroup: IResourceGroup[],
): GroupColumnConfig[] => {
  const listColumn: GroupColumnConfig[] = [];
  listResourceGroupId?.forEach((groupId: number) => {
    const resourceGroup = _.find(listResourceGroup, { id: groupId });
    if (!resourceGroup) {
      return;
    }
    let childColumn = getResourceColumn(resourceGroup);
    childColumn = childColumn?.map((config: ColumnConfig) => ({
      ...config,
      width: RESOURCE_COLUMN_WIDTH,
      render: (value: any, record: any) => {
        const resource: any = _.find(record?.listResource, { groupId });
        const text = resource?.[config?.dataIndex as any];
        if (isEncryptedText(text)) {
          return <EncryptedText />;
        }
        return text ? <TrimText text={text} maxLength={25} /> : <EmptyText />;
      },
    }));

    const groupColumn: GroupColumnConfig = {
      title: resourceGroup?.name,
      children: childColumn,
    };
    listColumn.push(groupColumn);
  });

  return listColumn;
};

const getCampaignProfileAdditionalColumn = (
  campaign: ICampaign | null,
): ColumnConfig[] => {
  if (!campaign) {
    return [];
  }

  let listColumn = getCampaignAdditionalColumn(campaign);
  listColumn = listColumn?.map((config: ColumnConfig) => ({
    ...config,
    width: PROFILE_COLUMN_WIDTH,
    render: (value: any, record: any) => {
      let text = record?.[config?.dataIndex as any];
      if (!text || isNaN(Number(text))) {
        return text ? <TrimText text={text} maxLength={37} /> : <EmptyText />;
      }

      text = getMoneyString(text?.toString());
      return text ? <TrimText text={text} maxLength={15} /> : <EmptyText />;
    },
  }));

  return listColumn;
};

export {
  getResourceColumn,
  getResourceGroupColumn,
  getCampaignProfileAdditionalColumn,
};
