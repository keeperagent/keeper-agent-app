import { AsyncResource } from "async_hooks";
import AsyncLock from "async-lock";
import { IWorkflowVariable } from "@/electron/type";
import { workflowDB } from "@/electron/database/workflow";
import { updateVariable } from "@/electron/simulator/util";

// one lock for the whole app: two runs can use the same workflow at the same time
const workflowLock = new AsyncLock();

export const saveWorkflowVariable = async (
  workflowId: number,
  variable: IWorkflowVariable,
): Promise<void> => {
  const saveTask = async () => {
    const [workflow, err] = await workflowDB.getOneWorkflow(workflowId);
    if (err) {
      throw err;
    }
    if (!workflow) {
      return;
    }

    // only the variables: the user can save new nodes in the editor at this moment
    const [, updateErr] = await workflowDB.updateWorkflow({
      id: workflowId,
      listVariable: updateVariable(workflow.listVariable || [], variable),
    });
    if (updateErr) {
      throw updateErr;
    }
  };

  await workflowLock.acquire(String(workflowId), AsyncResource.bind(saveTask));
};
