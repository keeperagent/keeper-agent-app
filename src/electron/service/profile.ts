import _ from "lodash";
import { IProfile, IResource } from "@/electron/type";
import { profileDB } from "@/electron/database/profile";
import { profileGroupDB } from "@/electron/database/profileGroup";
import { getResourceColumn } from "@/service/tableView";
import { WALLET_SHEET_HEADER, unlockWallet } from "./wallet";
import { unlockResource } from "./resource";
import { CANNOT_DECRYPT_ERROR } from "./encrypt";
import { exportDataToExcel, logEveryWhere } from "./util";

type IArray = any[];

const generateMix = (listArray: IArray[]): IArray => {
  const listLength = listArray?.map((array: IArray) => array?.length);
  const maxLength = _.max(listLength) || 0;
  const result: IArray[] = [];
  const mapArrayLength: { [key: string]: number } = {};
  listArray.forEach((array: IArray, index: number) => {
    mapArrayLength[index] = array.length;
  });

  for (let i = 0; i < maxLength; i++) {
    const resultItem: IArray = [];
    listArray.forEach((array: IArray, index: number) => {
      const length = mapArrayLength[index];
      const resultItemIndex = i % length;
      resultItem.push(array[resultItemIndex]);
    });

    result.push(resultItem);
  }

  return result;
};

const exportProfile = async ({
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
    let listProfile: IProfile[] = [];

    while (true) {
      const [res] = await profileDB.getListProfile(
        currentPage,
        pageSize,
        undefined,
        groupId,
      );

      const listData = res?.data || [];
      listProfile = [...listProfile, ...listData];

      if (listData.length === 0) {
        break;
      }

      currentPage += 1;
    }

    const { excelData, mergedColumnInfo, lockedCount } =
      await convertProfileDataToExcelData(listProfile, groupId, encryptKey);

    await exportDataToExcel(
      excelData,
      `${folderPath}/${fileName}.xlsx`,
      mergedColumnInfo,
    );
    return [lockedCount, null];
  } catch (err: any) {
    logEveryWhere({ message: `exportWallet() error: ${err?.message}` });
    return [0, err];
  }
};

/**
 * Decrypt a profile to export or show it. The wallet and each resource can have a different
 * key, so a part that this key can't open stays encrypted.
 */
const unlockProfile = <Profile extends IProfile>(
  profile: Profile,
  encryptKey: string,
) => {
  let isLocked = false;
  let isOpened = false;

  const checkUnlocked = (item: any, unlockedItem: any) => {
    // unlockWallet and unlockResource return the same object when the key is wrong
    if (unlockedItem === item) {
      isLocked = true;
      return;
    }
    const isChanged = Object.keys(item).some(
      (field) => field !== "isEncrypted" && item[field] !== unlockedItem[field],
    );
    if (isChanged) {
      isOpened = true;
    }
  };

  let wallet = profile?.wallet;
  if (wallet?.isEncrypted) {
    const unlockedWallet = unlockWallet(wallet, encryptKey);
    checkUnlocked(wallet, unlockedWallet);
    wallet = unlockedWallet;
  }

  const listResource = profile?.listResource?.map((resource: IResource) => {
    if (!resource?.isEncrypted) {
      return resource;
    }
    const unlockedResource = unlockResource(resource, encryptKey);
    checkUnlocked(resource, unlockedResource);
    return unlockedResource;
  });

  return {
    unlockedProfile: { ...profile, wallet, listResource },
    isLocked,
    isOpened,
  };
};

const convertProfileDataToExcelData = async (
  listProfileData: IProfile[],
  groupId: number,
  encryptKey?: string,
) => {
  const excelData = [];
  if (listProfileData.length === 0) {
    return { excelData: [[]], mergedColumnInfo: [], lockedCount: 0 };
  }

  const [profileGroup, err] = await profileGroupDB.getOneProfileGroup(groupId);
  if (err || !profileGroup) {
    return { excelData: [[]], mergedColumnInfo: [], lockedCount: 0 };
  }
  const isIncludeWallet = typeof profileGroup?.walletGroupId === "number";
  const groupedHeader = [];
  if (isIncludeWallet) {
    groupedHeader.push("Wallet", "", "");
  }
  profileGroup?.listResourceGroup?.forEach((resourceGroup) => {
    const columnConfig = getResourceColumn(resourceGroup);
    columnConfig?.forEach((column, index) => {
      groupedHeader.push(index === 0 ? resourceGroup.name : "");
    });
  });
  groupedHeader.push("");

  let sheetHeader: string[] = [];
  const mergedColumnInfo: any[] = [];
  if (isIncludeWallet) {
    mergedColumnInfo.push({
      s: { r: 0, c: 0 },
      e: { r: 0, c: 2 },
    });
    sheetHeader = [
      WALLET_SHEET_HEADER.ADDRESS,
      WALLET_SHEET_HEADER.PHRASE,
      WALLET_SHEET_HEADER.PRIVATE_KEY,
    ];
  }

  profileGroup?.listResourceGroup?.forEach((resourceGroup) => {
    const columnConfig = getResourceColumn(resourceGroup);
    const startIndex = sheetHeader?.length;
    mergedColumnInfo.push({
      s: { r: 0, c: startIndex },
      e: { r: 0, c: startIndex + columnConfig?.length - 1 },
    });
    columnConfig?.forEach((column) => sheetHeader.push(column?.title!));
  });
  sheetHeader.push(WALLET_SHEET_HEADER.IS_ENCRYPTED);

  // Push column name
  excelData.push(groupedHeader);
  excelData.push(sheetHeader);

  let lockedCount = 0;
  let hasOpened = false;

  // Iterate through each object in data
  for (const profile of listProfileData) {
    const row: any[] = [];

    let isProfileEncrypted = false;
    if (profile?.wallet?.isEncrypted) {
      isProfileEncrypted = true;
    }
    profile?.listResource?.forEach((resource) => {
      if (resource?.isEncrypted) {
        isProfileEncrypted = true;
      }
    });
    let profileData: any = profile;
    let isEncrypted = isProfileEncrypted ? "1" : "0";

    if (encryptKey && isProfileEncrypted) {
      const { unlockedProfile, isLocked, isOpened } = unlockProfile(
        profile,
        encryptKey,
      );
      profileData = unlockedProfile;
      if (isOpened) {
        hasOpened = true;
      }
      if (isLocked) {
        lockedCount += 1;
      } else {
        isEncrypted = "0";
      }
    }

    if (isIncludeWallet) {
      row.push(profileData?.wallet?.address);
      row.push(profileData?.wallet?.phrase);
      row.push(profileData?.wallet?.privateKey);
    }

    profileGroup?.listResourceGroup?.forEach((resourceGroup) => {
      const columnConfig = getResourceColumn(resourceGroup);
      const resource: any =
        _.find(profileData?.listResource, { groupId: resourceGroup?.id }) || {};
      columnConfig?.forEach((column) => {
        row.push(resource[column?.dataIndex!]);
      });
    });

    row.push(isEncrypted);
    excelData.push(row);
  }

  if (lockedCount > 0 && !hasOpened) {
    throw Error(CANNOT_DECRYPT_ERROR);
  }

  return { excelData, mergedColumnInfo, lockedCount };
};

export { generateMix, exportProfile, unlockProfile };
