import { app } from "electron";
import path from "path";
import {
  getDatabaseFileStatistic,
  getFolderStatistic,
} from "@/electron/service/file";
import {
  MESSAGE,
  RESPONSE_CODE,
  PROFILE_FOLDER,
  BASE_PROFILE_FOLDER,
  EXTENSION_FOLDER,
  TEMP_FOLDER,
  BROWSER_FOLDER,
  KA_SKILL_FOLDER,
} from "@/electron/constant";
import { TEMP_PROFILE_FOLDER } from "@/electron/simulator/constant";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import type { IFolder } from "@/electron/type";
import { createSampleFile } from "@/electron/service/sampleFile";
import type {
  IpcCreateSampleFilePayload,
  IpcFolderStatisticPayload,
} from "@/electron/ipcTypes";
import { onIpc } from "./helpers";

// used by many runs, so no profile owns them
const LIST_SHARED_FOLDER = [BASE_PROFILE_FOLDER, TEMP_PROFILE_FOLDER];

// the names are read each time, they can change while the sizes are still cached
const addProfileName = async (listFolder: IFolder[]): Promise<IFolder[]> => {
  const [mapProfile] = await campaignProfileDB.getMapProfileOfFolder(
    listFolder.map((folder) => folder.name),
  );
  if (!mapProfile) {
    return listFolder;
  }
  return listFolder.map((folder) => ({
    ...folder,
    ...mapProfile[folder.name],
    isWithoutProfile:
      !mapProfile[folder.name] && !LIST_SHARED_FOLDER.includes(folder.name),
  }));
};

export const fileController = () => {
  onIpc<IpcCreateSampleFilePayload>(
    MESSAGE.CREATE_SAMPLE_FILE,
    MESSAGE.CREATE_SAMPLE_FILE_RES,
    async (event, payload) => {
      const { folderPath, type, groupId } = payload;
      const [fileName, err] = await createSampleFile(folderPath, type, groupId);
      event.reply(MESSAGE.CREATE_SAMPLE_FILE_RES, {
        data: { fileName },
        error: err?.message,
      });
    },
  );

  onIpc<IpcFolderStatisticPayload>(
    MESSAGE.GET_PROFILE_FOLDER_STATISTIC,
    MESSAGE.GET_PROFILE_FOLDER_STATISTIC_RES,
    async (event, payload) => {
      const { limit } = payload;
      const folderPath = path.join(app.getPath("userData"), PROFILE_FOLDER);
      const [listFolder, totalFolder, totalSize, err] =
        await getFolderStatistic(folderPath, limit);
      if (err) {
        event.reply(MESSAGE.GET_PROFILE_FOLDER_STATISTIC_RES, {
          code: RESPONSE_CODE.ERROR,
          error: err?.message,
        });
        return;
      }

      event.reply(MESSAGE.GET_PROFILE_FOLDER_STATISTIC_RES, {
        data: await addProfileName(listFolder),
        totalFolder,
        totalSize,
      });
    },
  );

  onIpc<IpcFolderStatisticPayload>(
    MESSAGE.GET_EXTENSION_FOLDER_STATISTIC,
    MESSAGE.GET_EXTENSION_FOLDER_STATISTIC_RES,
    async (event, payload) => {
      const { limit } = payload;
      const folderPath = path.join(app.getPath("userData"), EXTENSION_FOLDER);
      const [listFolder, totalFolder, totalSize, err] =
        await getFolderStatistic(folderPath, limit);
      if (err) {
        event.reply(MESSAGE.GET_EXTENSION_FOLDER_STATISTIC_RES, {
          code: RESPONSE_CODE.ERROR,
          error: err?.message,
        });
        return;
      }

      event.reply(MESSAGE.GET_EXTENSION_FOLDER_STATISTIC_RES, {
        data: listFolder,
        totalFolder,
        totalSize,
      });
    },
  );

  onIpc<IpcFolderStatisticPayload>(
    MESSAGE.GET_TEMP_FOLDER_STATISTIC,
    MESSAGE.GET_TEMP_FOLDER_STATISTIC_RES,
    async (event, payload) => {
      const { limit } = payload;
      const folderPath = path.join(app.getPath("userData"), TEMP_FOLDER);
      const [listFolder, totalFolder, totalSize, err] =
        await getFolderStatistic(folderPath, limit);
      if (err) {
        event.reply(MESSAGE.GET_TEMP_FOLDER_STATISTIC_RES, {
          code: RESPONSE_CODE.ERROR,
          error: err,
        });
        return;
      }

      event.reply(MESSAGE.GET_TEMP_FOLDER_STATISTIC_RES, {
        data: listFolder,
        totalFolder,
        totalSize,
      });
    },
  );

  onIpc<IpcFolderStatisticPayload>(
    MESSAGE.GET_SKILL_FOLDER_STATISTIC,
    MESSAGE.GET_SKILL_FOLDER_STATISTIC_RES,
    async (event, payload) => {
      const { limit } = payload;
      const folderPath = path.join(app.getPath("userData"), KA_SKILL_FOLDER);
      const [listFolder, totalFolder, totalSize, err] =
        await getFolderStatistic(folderPath, limit);
      if (err) {
        event.reply(MESSAGE.GET_SKILL_FOLDER_STATISTIC_RES, {
          code: RESPONSE_CODE.ERROR,
          error: err?.message,
        });
        return;
      }

      event.reply(MESSAGE.GET_SKILL_FOLDER_STATISTIC_RES, {
        data: listFolder,
        totalFolder,
        totalSize,
      });
    },
  );

  onIpc<IpcFolderStatisticPayload>(
    MESSAGE.GET_BROWSER_FOLDER_STATISTIC,
    MESSAGE.GET_BROWSER_FOLDER_STATISTIC_RES,
    async (event, payload) => {
      const { limit } = payload;
      const folderPath = path.join(app.getPath("userData"), BROWSER_FOLDER);
      const [listFolder, totalFolder, totalSize, err] =
        await getFolderStatistic(folderPath, limit);
      if (err) {
        event.reply(MESSAGE.GET_BROWSER_FOLDER_STATISTIC_RES, {
          code: RESPONSE_CODE.ERROR,
          error: err,
        });
        return;
      }

      event.reply(MESSAGE.GET_BROWSER_FOLDER_STATISTIC_RES, {
        data: listFolder,
        totalFolder,
        totalSize,
      });
    },
  );

  onIpc(
    MESSAGE.GET_DATABASE_FILE_STATISTIC,
    MESSAGE.GET_DATABASE_FILE_STATISTIC_RES,
    async (event, _payload) => {
      const [fileInfo, err] = await getDatabaseFileStatistic();
      if (err) {
        event.reply(MESSAGE.GET_DATABASE_FILE_STATISTIC_RES, {
          code: RESPONSE_CODE.ERROR,
          error: err,
        });
        return;
      }

      event.reply(MESSAGE.GET_DATABASE_FILE_STATISTIC_RES, {
        data: fileInfo,
      });
    },
  );

  onIpc(
    MESSAGE.GET_FOLDER_PATH,
    MESSAGE.GET_FOLDER_PATH_RES,
    async (event, _payload) => {
      const profileFolderPath = path.join(
        app.getPath("userData"),
        PROFILE_FOLDER,
      );
      const extensionFolderPath = path.join(
        app.getPath("userData"),
        EXTENSION_FOLDER,
      );
      const tempFolderPath = path.join(app.getPath("userData"), TEMP_FOLDER);
      const skillFolderPath = path.join(
        app.getPath("userData"),
        KA_SKILL_FOLDER,
      );
      const browserFolderPath = path.join(
        app.getPath("userData"),
        BROWSER_FOLDER,
      );

      event.reply(MESSAGE.GET_FOLDER_PATH_RES, {
        data: {
          profileFolderPath,
          extensionFolderPath,
          tempFolderPath,
          skillFolderPath,
          browserFolderPath,
        },
      });
    },
  );
};
