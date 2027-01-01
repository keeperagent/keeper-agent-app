import xlsx from "xlsx";
import { isEncryptedText } from "@/electron/encryptedText";
import { resourceDB } from "@/electron/database/resource";
import { IResource, IResourceGroup } from "@/electron/type";
import { exportDataToExcel, logEveryWhere } from "./util";
import {
  encryptionService,
  checkDecryptResult,
  unlockItem,
  CANNOT_DECRYPT_ERROR,
} from "./encrypt";
import { resourceGroupDB } from "@/electron/database/resourceGroup";
import { getResourceColumn } from "@/service/tableView";
import { WALLET_SHEET_HEADER } from "./wallet";
import { NUMBER_OF_COLUMN, LIST_COLUMN_NAME } from "../constant";

export const SHEET_HEADER: { [key: string]: string } = Object.fromEntries(
  Array.from({ length: NUMBER_OF_COLUMN }, (_, i) => {
    const num = i + 1;
    return [`COLUMN_${num}`, `COLUMN_${num}`];
  }),
);

/**
 * Read one row of the import file. The column name can be "COLUMN_1" (sample file)
 * or the label, e.g. "Username" (file exported from the app).
 * Values that are already encrypted are marked, so the key can unlock them later.
 */
const getResourceFromRow = (
  row: any,
  groupId: number,
  resourceGroup: IResourceGroup,
): IResource => {
  const isRowEncrypted = Number(row[WALLET_SHEET_HEADER.IS_ENCRYPTED]) === 1;
  const resource: any = { groupId, isEncrypted: false };

  for (let i = 1; i <= NUMBER_OF_COLUMN; i++) {
    const label = (resourceGroup as any)?.[`col${i}Label`];
    const sampleValue = row[SHEET_HEADER[`COLUMN_${i}`]];
    // not "||": a cell can hold 0 or FALSE
    const colValue = sampleValue === undefined ? row[label] : sampleValue;
    resource[`col${i}`] = colValue;

    if (isRowEncrypted && isEncryptedText(colValue)) {
      resource[`col${i}IsEncrypt`] = true;
      resource.isEncrypted = true;
    }
  }

  return resource;
};

const NO_ENCRYPT_COLUMN_ERROR =
  "Nothing would be encrypted: turn on encryption for a column in the resource group, or turn it off here";

// with a key but no column marked for encryption, every value would be saved as normal text
const getNoEncryptColumnError = (
  resourceGroup: IResourceGroup,
  encryptKey?: string,
): Error | null => {
  const hasEncryptColumn = LIST_COLUMN_NAME.some((_columnName, index) =>
    Boolean((resourceGroup as any)[`col${index + 1}IsEncrypt`]),
  );
  return encryptKey && !hasEncryptColumn
    ? Error(NO_ENCRYPT_COLUMN_ERROR)
    : null;
};

// a value of an encrypted column that is still normal text
const hasPlainSecret = (
  resource: IResource,
  resourceGroup: IResourceGroup,
): boolean =>
  LIST_COLUMN_NAME.some((_columnName, index) => {
    const value = (resource as any)[`col${index + 1}`];
    const isSecretColumn = (resourceGroup as any)[`col${index + 1}IsEncrypt`];
    return Boolean(isSecretColumn && value) && !isEncryptedText(value);
  });

const importResourceFromFile = async (
  listFilePath: string[],
  groupId: number,
  resourceGroup: IResourceGroup,
  encryptKey?: string,
): Promise<Error | null> => {
  const noColumnErr = getNoEncryptColumnError(resourceGroup, encryptKey);
  if (noColumnErr) {
    return noColumnErr;
  }

  const listResource: IResource[] = [];
  let importErr: Error | null = null;

  listFilePath.forEach((filePath: string) => {
    const workbook = xlsx.readFile(filePath);

    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const listData = xlsx.utils.sheet_to_json(sheet);
    listData.forEach((data: any) => {
      let resource = getResourceFromRow(data, groupId, resourceGroup);
      // a row can have both kinds of values: only the normal text is encrypted
      if (encryptKey && hasPlainSecret(resource, resourceGroup)) {
        const [encryptedResource, err] = encryptEditedResource(
          resource,
          { groupId } as IResource,
          resourceGroup,
          encryptKey,
        );
        importErr = importErr || err;
        resource = encryptedResource || resource;
      }
      listResource.push(resource);
    });
  });

  if (importErr) {
    return importErr;
  }
  return await resourceDB.createBulkResource(listResource);
};

const exportResource = async ({
  groupId,
  folderPath,
  fileName,
  encryptKey,
}: {
  groupId: number;
  folderPath: string;
  fileName: string;
  encryptKey?: string;
}): Promise<[number, Error | null]> => {
  try {
    if (!groupId) {
      return [0, Error("@groupId is empty")];
    }
    if (!folderPath) {
      return [0, Error("@folderPath is empty")];
    }

    let currentPage = 1;
    const pageSize = 1000;
    let listResource: IResource[] = [];

    while (true) {
      const [res] = await resourceDB.getListResource({
        page: currentPage,
        pageSize,
        groupId,
      });

      const listData = res?.data || [];
      listResource = [...listResource, ...listData];

      if (listData.length === 0) {
        break;
      }

      currentPage += 1;
    }

    const { excelData, lockedCount } = await convertResourceDataToExcelData(
      listResource,
      groupId,
      encryptKey,
    );

    await exportDataToExcel(excelData, `${folderPath}/${fileName}.xlsx`);
    return [lockedCount, null];
  } catch (err: any) {
    logEveryWhere({ message: `exportWallet() error: ${err?.message}` });
    return [0, err];
  }
};

const encryptResource = (
  resource: IResource,
  resourceGroup: IResourceGroup,
  encryptKey?: string,
): IResource => {
  if (!encryptKey) {
    return { ...resource, isEncrypted: false };
  }

  const encrypted: any = { ...resource, isEncrypted: true };
  for (let i = 1; i <= NUMBER_OF_COLUMN; i++) {
    const colKey = `col${i}`;
    const colIsEncryptKey = `col${i}IsEncrypt`;
    const colValue = (resource as any)?.[colKey];
    const isEncrypt = Boolean((resourceGroup as any)?.[colIsEncryptKey]);
    encrypted[colKey] =
      colValue && isEncrypt
        ? encryptionService.encryptData(colValue, encryptKey)
        : colValue;
    encrypted[colIsEncryptKey] = (resourceGroup as any)?.[colIsEncryptKey];
  }

  return encrypted;
};

/**
 * Prepare an edited resource before saving it.
 * A value that is still encrypted (the list was not unlocked, so the form sent
 * back the same encrypted text) is kept as it is, never encrypted a second time.
 * The marks "isEncrypted" and "col1IsEncrypt" always match what is really saved.
 */
const encryptEditedResource = (
  editedResource: IResource,
  savedResource: IResource,
  resourceGroup: IResourceGroup,
  encryptKey?: string,
): [IResource | null, Error | null] => {
  const edited: any = editedResource;
  const saved: any = savedResource;
  const result: any = { ...editedResource, isEncrypted: false };

  for (let i = 1; i <= NUMBER_OF_COLUMN; i++) {
    const colKey = `col${i}`;
    const colIsEncryptKey = `col${i}IsEncrypt`;
    // the form only sends the columns it shows
    const colValue =
      edited[colKey] === undefined ? saved[colKey] : edited[colKey];
    const isStillEncrypted = isEncryptedText(colValue);
    const shouldEncrypt =
      Boolean(colValue) &&
      Boolean(encryptKey) &&
      Boolean((resourceGroup as any)[colIsEncryptKey]);

    /**
     * One resource must not have columns encrypted with different keys.
     * The saved value is checked too: an unlocked form sends normal text,
     * so a mistyped key would otherwise replace the right one
     */
    const isWrongKey = [saved[colKey], colValue]
      .filter(isEncryptedText)
      .some((value) => !encryptionService.decryptData(value, encryptKey));
    if (encryptKey && isWrongKey) {
      return [
        null,
        Error("This resource is already encrypted with a different key"),
      ];
    }

    result[colKey] =
      shouldEncrypt && !isStillEncrypted
        ? encryptionService.encryptData(colValue, encryptKey)
        : colValue;
    result[colIsEncryptKey] = isStillEncrypted || shouldEncrypt;
    if (result[colIsEncryptKey]) {
      result.isEncrypted = true;
    }
  }

  // no key means the switch is off, but a locked value can't be turned back into normal text
  if (!encryptKey && result.isEncrypted) {
    return [
      null,
      Error("Unlock this resource with its encrypt key to turn encryption off"),
    ];
  }

  const noColumnErr = getNoEncryptColumnError(resourceGroup, encryptKey);
  if (noColumnErr && !result.isEncrypted) {
    return [null, noColumnErr];
  }
  return [result, null];
};

const unlockResource = (resource: IResource, encryptKey: string): IResource => {
  return unlockItem(resource, LIST_COLUMN_NAME, encryptKey);
};

const decryptResource = (
  resource: IResource,
  encryptKey?: string,
): IResource => {
  if (!encryptKey || !resource?.isEncrypted) {
    return resource;
  }

  const decrypted: any = { ...resource, isEncrypted: false };
  for (let i = 1; i <= NUMBER_OF_COLUMN; i++) {
    const colKey = `col${i}`;
    const colIsEncryptKey = `col${i}IsEncrypt`;
    const colValue = (resource as any)?.[colKey];
    const isEncrypt = Boolean((resource as any)?.[colIsEncryptKey]);
    decrypted[colKey] =
      colValue && isEncrypt
        ? encryptionService.decryptData(colValue, encryptKey)
        : colValue;
  }

  return decrypted;
};

const convertResourceDataToExcelData = async (
  listResourceData: IResource[],
  groupId: number,
  encryptKey?: string,
) => {
  const excelData = [];
  if (listResourceData.length === 0) {
    return { excelData: [], lockedCount: 0 };
  }

  const [group, err] = await resourceGroupDB.getOneResourceGroup(groupId);
  if (err || !group) {
    return { excelData: [], lockedCount: 0 };
  }
  const columnConfig = getResourceColumn(group);
  const listField = columnConfig?.map((column) => column?.dataIndex!);
  const sheetHeader = columnConfig?.map((column) => column?.title);
  sheetHeader.push(WALLET_SHEET_HEADER.IS_ENCRYPTED);

  // Push column name
  excelData.push(sheetHeader);

  let lockedCount = 0;
  let hasOpened = false;

  // Iterate through each object in data
  for (const resource of listResourceData) {
    const row: any[] = [];

    let resourceData: any = resource;
    let isEncrypted = resource?.isEncrypted ? "1" : "0";

    if (encryptKey && resource?.isEncrypted) {
      const decrypted = decryptResource({ ...resource }, encryptKey);
      const { isLocked, isOpened } = checkDecryptResult(
        resource,
        decrypted,
        listField,
      );
      if (isOpened) {
        hasOpened = true;
      }
      // keep it encrypted in the file, never write empty cells
      if (isLocked) {
        lockedCount += 1;
      } else {
        resourceData = decrypted;
        isEncrypted = "0";
      }
    }

    columnConfig?.forEach((column) => {
      row.push(resourceData[column?.dataIndex!]);
    });
    row.push(isEncrypted);
    excelData.push(row);
  }

  if (lockedCount > 0 && !hasOpened) {
    throw Error(CANNOT_DECRYPT_ERROR);
  }

  return { excelData, lockedCount };
};

export {
  importResourceFromFile,
  exportResource,
  encryptResource,
  encryptEditedResource,
  getNoEncryptColumnError,
  decryptResource,
  unlockResource,
};
