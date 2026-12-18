import { MESSAGE } from "@/electron/constant";
import { pipelineExecutionDB } from "@/electron/database/pipelineExecution";
import type {
  IpcDeletePayload,
  IpcGetListPipelineExecutionPayload,
  IpcIdPayload,
} from "@/electron/ipcTypes";
import { onIpc } from "./helpers";

export const pipelineExecutionController = () => {
  onIpc<IpcGetListPipelineExecutionPayload>(
    MESSAGE.GET_LIST_PIPELINE_EXECUTION,
    MESSAGE.GET_LIST_PIPELINE_EXECUTION_RES,
    async (event, payload) => {
      const [res, err] = await pipelineExecutionDB.getListExecution({
        ...payload,
        page: payload?.page || 1,
        pageSize: payload?.pageSize || 20,
      });
      if (err) {
        event.reply(MESSAGE.GET_LIST_PIPELINE_EXECUTION_RES, {
          error: err.message,
        });
        return;
      }
      event.reply(MESSAGE.GET_LIST_PIPELINE_EXECUTION_RES, { data: res });
    },
  );

  onIpc<IpcIdPayload>(
    MESSAGE.GET_ONE_PIPELINE_EXECUTION,
    MESSAGE.GET_ONE_PIPELINE_EXECUTION_RES,
    async (event, payload) => {
      const [res, err] = await pipelineExecutionDB.getOneExecution(payload.id);
      if (err) {
        event.reply(MESSAGE.GET_ONE_PIPELINE_EXECUTION_RES, {
          error: err.message,
        });
        return;
      }
      event.reply(MESSAGE.GET_ONE_PIPELINE_EXECUTION_RES, { data: res });
    },
  );

  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_PIPELINE_EXECUTION,
    MESSAGE.DELETE_PIPELINE_EXECUTION_RES,
    async (event, payload) => {
      const count = await pipelineExecutionDB.deleteFinishedByIds(
        payload?.data || [],
      );
      event.reply(MESSAGE.DELETE_PIPELINE_EXECUTION_RES, { data: count });
    },
  );
};
