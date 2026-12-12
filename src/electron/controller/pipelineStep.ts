import { MESSAGE } from "@/electron/constant";
import { pipelineStepDB } from "@/electron/database/pipelineStep";
import { workflowManager } from "@/electron/simulator/workflow";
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

      for (const jobId of data) {
        const [job] = await pipelineStepDB.getOneStep(jobId);
        if (!job) {
          continue;
        }

        const workflow = await workflowManager.getWorkflow(
          job?.workflowId!,
          job?.campaignId!,
          job?.pipelineId!,
        );
        await workflow.stopWorkflow();
        workflowManager.clearWorkflow(
          job?.workflowId!,
          job?.campaignId!,
          job?.pipelineId!,
        );
      }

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
