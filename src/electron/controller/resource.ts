import { resourceDB } from "@/electron/database/resource";
import { resourceGroupDB } from "@/electron/database/resourceGroup";
import {
  importResourceFromFile,
  encryptResource,
  encryptEditedResource,
  getNoEncryptColumnError,
  unlockResource,
  exportResource,
} from "@/electron/service/resource";
import { MESSAGE } from "@/electron/constant";
import { IResource } from "@/electron/type";
import { onIpc } from "./helpers";
import type {
  IpcImportResourcePayload,
  IpcExportResourcePayload,
  IpcGetListResourcePayload,
  IpcCreateResourcePayload,
  IpcUpdateResourcePayload,
  IpcDeletePayload,
} from "@/electron/ipcTypes";

export const resourceController = () => {
  onIpc<IpcImportResourcePayload>(
    MESSAGE.IMPORT_RESOURCE,
    MESSAGE.IMPORT_RESOURCE_RES,
    async (event, payload) => {
      const { listFilePath = [], groupId, encryptKey } = payload;
      const [resourceGroup, err] =
        await resourceGroupDB.getOneResourceGroup(groupId);
      if (err || !resourceGroup) {
        event.reply(MESSAGE.IMPORT_RESOURCE_RES, {
          error: err?.message,
        });
        return;
      }

      const importErr = await importResourceFromFile(
        listFilePath,
        groupId,
        resourceGroup,
        encryptKey,
      );
      event.reply(MESSAGE.IMPORT_RESOURCE_RES, {
        data: !importErr,
        error: importErr?.message,
      });
    },
  );

  onIpc<IpcExportResourcePayload>(
    MESSAGE.EXPORT_RESOURCE,
    MESSAGE.EXPORT_RESOURCE_RES,
    async (event, payload) => {
      const { groupId, folderPath, fileName, encryptKey } = payload;
      const [lockedCount, err] = await exportResource({
        groupId,
        folderPath,
        fileName,
        encryptKey,
      });

      event.reply(MESSAGE.EXPORT_RESOURCE_RES, {
        data: { lockedCount },
        error: err?.message,
      });
    },
  );

  onIpc<IpcGetListResourcePayload>(
    MESSAGE.GET_LIST_RESOURCE,
    MESSAGE.GET_LIST_RESOURCE_RES,
    async (event, payload) => {
      const { page, pageSize, searchText, groupId, encryptKey } = payload;
      const [res] = await resourceDB.getListResource({
        page,
        pageSize,
        searchText,
        groupId,
      });

      let listData = res?.data;
      if (encryptKey) {
        listData = listData?.map((resource: IResource) =>
          unlockResource(resource, encryptKey),
        );
      }

      event.reply(MESSAGE.GET_LIST_RESOURCE_RES, {
        data: { ...res, data: listData },
      });
    },
  );

  onIpc<IpcCreateResourcePayload>(
    MESSAGE.CREATE_RESOURCE,
    MESSAGE.CREATE_RESOURCE_RES,
    async (event, payload) => {
      const { encryptKey, data } = payload;
      let encryptedData: IResource = data;
      const groupId = encryptedData.groupId!;
      const [resourceGroup, err] =
        await resourceGroupDB.getOneResourceGroup(groupId);

      if (err || !resourceGroup) {
        event.reply(MESSAGE.CREATE_RESOURCE_RES, {
          error: err?.message,
        });
        return;
      }

      const noColumnErr = getNoEncryptColumnError(resourceGroup, encryptKey);
      if (noColumnErr) {
        event.reply(MESSAGE.CREATE_RESOURCE_RES, {
          error: noColumnErr.message,
        });
        return;
      }

      if (encryptKey) {
        encryptedData = encryptResource(
          encryptedData,
          resourceGroup,
          encryptKey,
        );
      }

      const [res, createErr] = await resourceDB.createResource(encryptedData);
      if (createErr) {
        event.reply(MESSAGE.CREATE_RESOURCE_RES, { error: createErr?.message });
        return;
      }
      event.reply(MESSAGE.CREATE_RESOURCE_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcUpdateResourcePayload>(
    MESSAGE.UPDATE_RESOURCE,
    MESSAGE.UPDATE_RESOURCE_RES,
    async (event, payload) => {
      const { encryptKey, data } = payload;
      const [savedResource, savedResourceErr] = await resourceDB.getOneResource(
        data?.id!,
      );
      if (savedResourceErr || !savedResource) {
        event.reply(MESSAGE.UPDATE_RESOURCE_RES, {
          error: savedResourceErr?.message || "Resource not found",
        });
        return;
      }

      const [resourceGroup, resourceGroupErr] =
        await resourceGroupDB.getOneResourceGroup(savedResource.groupId!);
      if (resourceGroupErr || !resourceGroup) {
        event.reply(MESSAGE.UPDATE_RESOURCE_RES, {
          error: resourceGroupErr?.message || "Resource group not found",
        });
        return;
      }

      const [encryptedData, encryptErr] = encryptEditedResource(
        data,
        savedResource,
        resourceGroup,
        encryptKey,
      );
      if (encryptErr || !encryptedData) {
        event.reply(MESSAGE.UPDATE_RESOURCE_RES, {
          error: encryptErr?.message,
        });
        return;
      }

      const [res, err] = await resourceDB.updateResource(encryptedData);
      if (err) {
        event.reply(MESSAGE.UPDATE_RESOURCE_RES, { error: err?.message });
        return;
      }
      event.reply(MESSAGE.UPDATE_RESOURCE_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_RESOURCE,
    MESSAGE.DELETE_RESOURCE_RES,
    async (event, payload) => {
      const [res, err] = await resourceDB.deleteResource(payload?.data);
      if (err) {
        event.reply(MESSAGE.DELETE_RESOURCE_RES, { error: err?.message });
        return;
      }
      event.reply(MESSAGE.DELETE_RESOURCE_RES, {
        data: res,
      });
    },
  );
};
