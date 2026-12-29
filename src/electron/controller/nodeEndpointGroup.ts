import _ from "lodash";
import { INodeEndpointGroup } from "@/electron/type";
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

// a group that a workflow or an agent uses is never deleted
const getUsedByError = async (listGroupId: number[]): Promise<string> => {
  const listGroup = await nodeEndpointGroupDB.addListUsedBy(
    listGroupId.map((id) => ({ id }) as INodeEndpointGroup),
  );
  // no list means the check failed, so it is not safe to delete
  if (listGroup.some((group) => !group.listUsedBy)) {
    return "Nothing was deleted. Can not check where the group is used";
  }

  const listUser = listGroup.flatMap((group) => group.listUsedBy || []);
  if (listUser.length === 0) {
    return "";
  }
  const listName = _.uniq(
    listUser.map(({ type, name }) => `${type.toLowerCase()} "${name}"`),
  );
  return `Nothing was deleted. The group is used by ${listName.join(", ")}`;
};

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
      const usedByError = await getUsedByError(payload?.data || []);
      if (usedByError) {
        event.reply(MESSAGE.DELETE_NODE_ENDPOINT_GROUP_RES, {
          error: usedByError,
        });
        return;
      }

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
