import { nodeEndpointGroupDB } from "@/electron/database/nodeEndpointGroup";
import { MESSAGE } from "@/electron/constant";
import { loadRpcLimits } from "@/electron/service/limit/rpcLimitLoader";
import { onIpc } from "./helpers";
import type {
  IpcGetListNodeEndpointGroupPayload,
  IpcIdPayload,
  IpcCreateNodeEndpointGroupPayload,
  IpcUpdateNodeEndpointGroupPayload,
  IpcDeletePayload,
} from "@/electron/ipcTypes";

export const nodeEndpointGroupController = () => {
  onIpc<IpcGetListNodeEndpointGroupPayload>(
    MESSAGE.GET_LIST_NODE_ENDPOINT_GROUP,
    MESSAGE.GET_LIST_NODE_ENDPOINT_GROUP_RES,
    async (event, payload) => {
      const { page, pageSize, searchText } = payload;
      const [res] = await nodeEndpointGroupDB.getListNodeEndpointGroup(
        page,
        pageSize,
        searchText,
      );
      const listGroup = await nodeEndpointGroupDB.addListUsedBy(
        res?.data || [],
      );
      event.reply(MESSAGE.GET_LIST_NODE_ENDPOINT_GROUP_RES, {
        data: res ? { ...res, data: listGroup } : res,
      });
    },
  );

  onIpc<IpcIdPayload>(
    MESSAGE.GET_ONE_NODE_ENDPOINT_GROUP,
    MESSAGE.GET_ONE_NODE_ENDPOINT_GROUP_RES,
    async (event, payload) => {
      const { id } = payload;
      const [res] = await nodeEndpointGroupDB.getOneNodeEndpointGroup(id);

      event.reply(MESSAGE.GET_ONE_NODE_ENDPOINT_GROUP_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcCreateNodeEndpointGroupPayload>(
    MESSAGE.CREATE_NODE_ENDPOINT_GROUP,
    MESSAGE.CREATE_NODE_ENDPOINT_GROUP_RES,
    async (event, payload) => {
      const [res, err] = await nodeEndpointGroupDB.createNodeEndpointGroup(
        payload?.data,
      );
      if (err) {
        event.reply(MESSAGE.CREATE_NODE_ENDPOINT_GROUP_RES, {
          error: err?.message,
        });
        return;
      }
      await loadRpcLimits();
      event.reply(MESSAGE.CREATE_NODE_ENDPOINT_GROUP_RES, {
        data: res,
      });
    },
  );

  onIpc<IpcUpdateNodeEndpointGroupPayload>(
    MESSAGE.UPDATE_NODE_ENDPOINT_GROUP,
    MESSAGE.UPDATE_NODE_ENDPOINT_GROUP_RES,
    async (event, payload) => {
      const [res, err] = await nodeEndpointGroupDB.updateNodeEndpointGroup(
        payload?.data,
      );
      if (err) {
        event.reply(MESSAGE.UPDATE_NODE_ENDPOINT_GROUP_RES, {
          error: err?.message,
        });
        return;
      }
      await loadRpcLimits();
      const [group] = await nodeEndpointGroupDB.addListUsedBy(res ? [res] : []);
      event.reply(MESSAGE.UPDATE_NODE_ENDPOINT_GROUP_RES, {
        data: group || res,
      });
    },
  );

  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_NODE_ENDPOINT_GROUP,
    MESSAGE.DELETE_NODE_ENDPOINT_GROUP_RES,
    async (event, payload) => {
      const [res, err] = await nodeEndpointGroupDB.deleteNodeEndpointGroup(
        payload?.data,
      );
      if (err) {
        event.reply(MESSAGE.DELETE_NODE_ENDPOINT_GROUP_RES, {
          error: err?.message,
        });
        return;
      }
      await loadRpcLimits();
      event.reply(MESSAGE.DELETE_NODE_ENDPOINT_GROUP_RES, {
        data: res,
      });
    },
  );
};
