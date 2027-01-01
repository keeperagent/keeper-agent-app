import _ from "lodash";
import path from "path";
import { logEveryWhere } from "./util";
import { readJsonFile, writeJsonFile } from "./jsonFile";
import { campaignDB } from "@/electron/database/campaign";
import { NUMBER_OF_COLUMN } from "@/electron/constant";

const LIST_SHARED_FIELD = [
  ...Array.from({ length: NUMBER_OF_COLUMN }, (_value, index) => {
    const column = `col${index + 1}`;
    return [`${column}Variable`, `${column}Label`];
  }).flat(),
  "sortField",
  "sortOrder",
  "listTokenAddress",
];

export const exportCampaignConfig = async (
  campaignId: number,
  folderPath: string,
  fileName: string,
): Promise<Error | null> => {
  try {
    const [campaign, err] = await campaignDB.getOneCampaign(campaignId);
    if (err) {
      return err;
    }
    if (!campaign) {
      return new Error("Campaign not found");
    }

    await writeJsonFile(
      folderPath,
      fileName,
      _.pick(campaign, LIST_SHARED_FIELD),
    );
    return null;
  } catch (err: any) {
    logEveryWhere({ message: `exportCampaignConfig() error: ${err?.message}` });
    return err;
  }
};

export const importCampaignConfig = async (
  campaignId: number,
  filePath: string,
): Promise<Error | null> => {
  try {
    const fileData = await readJsonFile(filePath);
    const campaignInfo = _.pick(fileData, LIST_SHARED_FIELD);
    if (_.isEmpty(campaignInfo)) {
      return Error(
        `"${path.basename(filePath)}" is not a campaign settings file`,
      );
    }

    const [, errUpdate] = await campaignDB.updateCampaign({
      ...campaignInfo,
      id: campaignId,
    });
    return errUpdate;
  } catch (err: any) {
    logEveryWhere({ message: `importCampaignConfig() error: ${err?.message}` });
    return err;
  }
};
