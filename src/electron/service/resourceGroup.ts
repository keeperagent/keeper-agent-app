import _ from "lodash";
import path from "path";
import { resourceGroupDB } from "@/electron/database/resourceGroup";
import { NUMBER_OF_COLUMN } from "@/electron/constant";
import { logEveryWhere } from "./util";
import { readJsonFile, writeJsonFile } from "./jsonFile";

const LIST_SHARED_FIELD = Array.from(
  { length: NUMBER_OF_COLUMN },
  (_value, index) => {
    const column = `col${index + 1}`;
    return [`${column}Variable`, `${column}Label`, `${column}IsEncrypt`];
  },
).flat();

export const exportResourceGroupConfig = async (
  resourceGroupId: number,
  folderPath: string,
  fileName: string,
): Promise<Error | null> => {
  try {
    const [resourceGroup, err] =
      await resourceGroupDB.getOneResourceGroup(resourceGroupId);
    if (err) {
      return err;
    }
    if (!resourceGroup) {
      return new Error("ResourceGroup not found");
    }

    await writeJsonFile(
      folderPath,
      fileName,
      _.pick(resourceGroup, LIST_SHARED_FIELD),
    );
    return null;
  } catch (err: any) {
    logEveryWhere({
      message: `exportResourceGroupConfig() error: ${err?.message}`,
    });
    return err;
  }
};

export const importResourceGroupConfig = async (
  resourceGroupId: number,
  filePath: string,
): Promise<Error | null> => {
  try {
    const fileData = await readJsonFile(filePath);
    const configInfo = _.pick(fileData, LIST_SHARED_FIELD);
    if (_.isEmpty(configInfo)) {
      return Error(
        `"${path.basename(filePath)}" is not a resource group settings file`,
      );
    }

    const [, errUpdate] = await resourceGroupDB.updateResourceGroup({
      ...configInfo,
      id: resourceGroupId,
    });
    return errUpdate;
  } catch (err: any) {
    logEveryWhere({
      message: `importResourceGroupConfig() error: ${err?.message}`,
    });
    return err;
  }
};
