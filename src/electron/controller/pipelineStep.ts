import { MESSAGE } from "@/electron/constant";
import { pipelineStepDB } from "@/electron/database/pipelineStep";
import { runManager } from "@/electron/simulator/workflow/runManager";
import type {
  IpcDeletePayload,
  IpcUpdateStepPayload,
} from "@/electron/ipcTypes";
import { onIpc } from "./helpers";

export const runStepController = () => {
  onIpc<IpcDeletePayload>(
    MESSAGE.DELETE_STEP,
    MESSAGE.DELETE_STEP_RES,
    async (event, payload) => {
      const { data = [] } = payload;

      await runManager.stopWhere(
        (running) =>
          Boolean(running.pipelineStepId) &&
          data.includes(running.pipelineStepId!),
      );

      const err = await pipelineStepDB.deleteStep({ id: data });
      event.reply(MESSAGE.DELETE_STEP_RES, {
        error: err?.message,
      });
    },
  );

  onIpc<IpcUpdateStepPayload>(
    MESSAGE.UPDATE_STEP,
    MESSAGE.UPDATE_STEP_RES,
    async (event, payload) => {
      const { id, ...fields } = payload;
      const [updated, err] = await pipelineStepDB.updateStep({ id, ...fields });
      event.reply(MESSAGE.UPDATE_STEP_RES, {
        data: updated,
        error: err?.message,
      });
    },
  );
};
