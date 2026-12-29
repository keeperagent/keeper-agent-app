import fs from "fs";
import path from "path";
import { resourceGroupDB } from "@/electron/database/resourceGroup";
import { getResourceColumn } from "@/service/tableView";
import { SAMPLE_FILE_TYPE } from "@/electron/constant";
import { exportDataToExcel, logEveryWhere } from "./util";
import { WALLET_SHEET_HEADER } from "./wallet";
import { SHEET_HEADER } from "./resource";

// never write over a sample file that the user already filled in, e.g. "sample_wallet_1.xlsx"
const getUnusedFileName = (folderPath: string, baseName: string) => {
  let fileName = baseName;
  let index = 1;
  while (fs.existsSync(path.join(folderPath, `${fileName}.xlsx`))) {
    fileName = `${baseName}_${index}`;
    index += 1;
  }
  return fileName;
};

/**
 * Create an empty Excel file with only the column names, to fill in and import.
 * A resource file has the columns of the group. Without a group it has
 * "COLUMN_1", "COLUMN_2"..., which can be imported into any group.
 */
const createSampleFile = async (
  folderPath: string,
  type: string,
  groupId?: number,
): Promise<[string | null, Error | null]> => {
  try {
    if (!folderPath) {
      return [null, Error("@folderPath is empty")];
    }

    let listHeader: string[] = [
      WALLET_SHEET_HEADER.ADDRESS,
      WALLET_SHEET_HEADER.PHRASE,
      WALLET_SHEET_HEADER.PRIVATE_KEY,
    ];
    let baseName = "sample_wallet";

    if (type === SAMPLE_FILE_TYPE.RESOURCE) {
      listHeader = Object.values(SHEET_HEADER);
      baseName = "sample_resource";
    }

    if (type === SAMPLE_FILE_TYPE.RESOURCE && groupId) {
      const [resourceGroup, err] =
        await resourceGroupDB.getOneResourceGroup(groupId);
      if (err || !resourceGroup) {
        return [null, err || Error("Resource group not found")];
      }

      listHeader = getResourceColumn(resourceGroup).map(
        (column) => column?.title!,
      );
      if (listHeader.length === 0) {
        return [null, Error("This resource group has no columns")];
      }

      // keep only letters and numbers, because a name like "A/B" is not a valid file name
      const groupName = (resourceGroup?.name || "")
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}]+/gu, "_");
      baseName = `sample_${groupName}`;
    }

    const fileName = getUnusedFileName(folderPath, baseName);
    await exportDataToExcel([listHeader], `${folderPath}/${fileName}.xlsx`);
    return [`${fileName}.xlsx`, null];
  } catch (err: any) {
    logEveryWhere({ message: `createSampleFile() error: ${err?.message}` });
    return [null, err];
  }
};

export { createSampleFile };
