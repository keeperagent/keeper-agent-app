import _ from "lodash";
import path from "path";
import { workflowDB } from "@/electron/database/workflow";
import { IWorkflow } from "@/electron/type";
import { logEveryWhere } from "./util";
import { readJsonFile, writeJsonFile } from "./jsonFile";

const LIST_SHARED_FIELD = [
  "name",
  "note",
  "data",
  "listVariable",
  "numberOfThread",
  "numberOfRound",
  "windowWidth",
  "windowHeight",
  "isFullScreen",
];

const exportWorkflow = async (params: {
  listWorkflowId: number[];
  folderPath: string;
  fileName: string;
}): Promise<Error | null> => {
  const { listWorkflowId, folderPath, fileName } = params;
  try {
    if (!listWorkflowId || listWorkflowId?.length === 0) {
      return Error("@listWorkflowId is empty");
    }
    if (!folderPath) {
      return Error("@folderPath is empty");
    }

    const [res, err] = await workflowDB.getListWorkflowById(listWorkflowId);
    if (err) {
      return err;
    }

    const listWorkflowInfo = (res || []).map((workflow: IWorkflow) => ({
      ..._.pick(workflow, LIST_SHARED_FIELD),
      data: JSON.parse(workflow?.data || "{}"),
    }));
    await writeJsonFile(folderPath, fileName, listWorkflowInfo);

    return null;
  } catch (err: any) {
    logEveryWhere({ message: `exportWorkflow() error: ${err?.message}` });
    return err;
  }
};

const readWorkflowFile = async (filePath: string): Promise<IWorkflow[]> => {
  const listWorkflowInfo = await readJsonFile(filePath);
  const isValid =
    Array.isArray(listWorkflowInfo) &&
    listWorkflowInfo.length > 0 &&
    listWorkflowInfo.every((workflow) => _.isPlainObject(workflow?.data));
  if (!isValid) {
    throw Error(`"${path.basename(filePath)}" is not a workflow file`);
  }

  return listWorkflowInfo.map((workflow) => ({
    ..._.pick(workflow, LIST_SHARED_FIELD),
    data: JSON.stringify(workflow.data),
  }));
};

const importWorkflow = async (
  listFilePath: string[],
): Promise<Error | null> => {
  try {
    const listFile = await Promise.all(listFilePath.map(readWorkflowFile));
    return await workflowDB.createBulkWorkflow(listFile.flat());
  } catch (err: any) {
    logEveryWhere({ message: `importWorkflow() error: ${err?.message}` });
    return err;
  }
};

export { exportWorkflow, importWorkflow };
