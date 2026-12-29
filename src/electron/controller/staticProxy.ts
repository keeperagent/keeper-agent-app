import { staticProxyDB } from "@/electron/database/staticProxy";
import { MESSAGE, RESPONSE_CODE } from "@/electron/constant";
import { getUsedByCampaignError, onIpc } from "./helpers";
import type {
  IpcGetListStaticProxyPayload,
  IpcCreateStaticProxyPayload,
  IpcUpdateStaticProxyPayload,
  IpcDeletePayload,
} from "@/electron/ipcTypes";

export const staticProxyController = () => {
  onIpc<IpcGetListStaticProxyPayload>(
    MESSAGE.GET_LIST_PROXY,
    MESSAGE.GET_LIST_PROXY_RES,
    async (event, payload) => {
      const { page, pageSize, searchText, groupId } = payload;
      const [res] = await staticProxyDB.getListStaticProxy(
        page,
        pageSize,
        searchText,
        groupId,
      );
      event.reply(MESSAGE.GET_LIST_PROXY_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcCreateStaticProxyPayload>(
    MESSAGE.CREATE_PROXY,
    MESSAGE.CREATE_PROXY_RES,
    async (event, payload) => {
      const err = await staticProxyDB.createBulkStaticProxy(payload?.data);

      event.reply(MESSAGE.CREATE_PROXY_RES, {
        error: err?.message,
      });
    },
  );

  onIpc<IpcUpdateStaticProxyPayload>(
    MESSAGE.UPDATE_PROXY,
    MESSAGE.UPDATE_PROXY_RES,
    async (event, payload) => {
      const [res, err] = await staticProxyDB.updateStaticProxy(payload?.data);
      if (err) {
        event.reply(MESSAGE.UPDATE_PROXY_RES, {
          code: RESPONSE_CODE.DUPLICATE_ERROR,
          error: err?.message,
        });
        return;
      }

      event.reply(MESSAGE.UPDATE_PROXY_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_PROXY,
    MESSAGE.DELETE_PROXY_RES,
    async (event, payload) => {
      const listProxyId: number[] = payload?.data;

      // the database also deletes the campaign profiles of a deleted proxy,
      // so a proxy that a campaign uses is never deleted
      const listCampaign =
        await staticProxyDB.getListCampaignByProxy(listProxyId);
      if (listCampaign.length > 0) {
        event.reply(MESSAGE.DELETE_PROXY_RES, {
          error: getUsedByCampaignError("Proxy", listCampaign),
        });
        return;
      }

      await staticProxyDB.releaseProxy(listProxyId);
      const [res, err] = await staticProxyDB.deleteStaticProxy(listProxyId);
      if (err) {
        event.reply(MESSAGE.DELETE_PROXY_RES, { error: err?.message });
        return;
      }
      event.reply(MESSAGE.DELETE_PROXY_RES, {
        data: res,
      });
    },
  );
};
