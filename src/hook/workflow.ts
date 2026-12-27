import { useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { message } from "antd";
import { uid } from "uid/secure";
import { MESSAGE } from "@/electron/constant";
import {
  IWorkflow,
  IWorkflowOutputView,
  IWorkflowStats,
} from "@/electron/type";
import {
  actSaveCreateWorkflow,
  actSaveGetListWorkflow,
  actSaveUpdateWorkflow,
  actSaveSelectedWorkflow,
} from "@/redux/workflow";
import { actClearAgentReferences } from "@/redux/workflowRunner";
import type { IpcGetListWorkflowPayload } from "@/electron/ipcTypes";
import { useTranslation } from "./useTranslation";
import { useIpcAction } from "./useIpcAction";

const useGetListWorkflow = () => {
  const { execute: getListWorkflow, loading } =
    useIpcAction<IpcGetListWorkflowPayload>(
      MESSAGE.GET_LIST_WORKFLOW,
      MESSAGE.GET_LIST_WORKFLOW_RES,
      {
        onSuccess: (payload, dispatch) =>
          dispatch(actSaveGetListWorkflow(payload?.data)),
      },
    );

  // reload after a run changes, without the loading spinner
  const reloadListWorkflow = (payload: IpcGetListWorkflowPayload) => {
    window?.electron?.send(MESSAGE.GET_LIST_WORKFLOW, payload);
  };
  return { loading, getListWorkflow, reloadListWorkflow };
};

const useGetWorkflowStats = () => {
  const [data, setData] = useState<IWorkflowStats | null>(null);
  const { execute, loading } = useIpcAction(
    MESSAGE.GET_WORKFLOW_STATS,
    MESSAGE.GET_WORKFLOW_STATS_RES,
    {
      onSuccess: (payload: any) => setData(payload?.data || null),
    },
  );
  const getWorkflowStats = () => execute({});

  return { data, loading, getWorkflowStats };
};

const useGetOneWorkflow = () => {
  const { execute, loading } = useIpcAction(
    MESSAGE.GET_ONE_WORKFLOW,
    MESSAGE.GET_ONE_WORKFLOW_RES,
    {
      onSuccess: (payload, dispatch) =>
        dispatch(actSaveSelectedWorkflow(payload?.data)),
    },
  );

  const getOneWorkflow = (id: number) => execute({ id });
  return { loading, getOneWorkflow };
};

const useDeleteWorkflow = () => {
  const deletingIdsRef = useRef<number[]>([]);
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.DELETE_WORKFLOW,
    MESSAGE.DELETE_WORKFLOW_RES,
    {
      onSuccess: (_payload, dispatch) => {
        dispatch(actClearAgentReferences(deletingIdsRef.current));
        deletingIdsRef.current = [];
      },
      onError: (error) => message?.error(error),
    },
  );

  const deleteWorkflow = (listId: number[]) => {
    deletingIdsRef.current = listId;
    execute({ data: listId });
  };
  return { deleteWorkflow, loading, isSuccess };
};

// Uses a unique requestId so concurrent saves don't cross-pollinate — not
// compatible with the shared listener in useIpcAction.
const useUpdateWorkflow = () => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // true only when the workflow is really saved
  const updateWorkflow = async (data: IWorkflow): Promise<boolean> => {
    setLoading(true);
    setIsSuccess(false);
    const uniqueID = uid(25);
    window?.electron?.send(MESSAGE.UPDATE_WORKFLOW, {
      data,
      requestId: uniqueID,
    });

    return new Promise<boolean>((resolve) => {
      let unsubscribe: (() => void) | undefined;
      const handler = (_event: any, payload: any) => {
        const { requestId, data, error } = payload;
        if (requestId !== uniqueID) {
          return;
        }
        unsubscribe?.();
        setLoading(false);
        if (error) {
          setIsSuccess(false);
          message?.error(error);
        } else {
          setIsSuccess(true);
          dispatch(actSaveUpdateWorkflow(data));
        }
        resolve(!error);
      };
      unsubscribe = window?.electron?.on(MESSAGE.UPDATE_WORKFLOW_RES, handler);
    });
  };

  return { updateWorkflow, loading, isSuccess };
};

const useCreateWorkflow = () => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const createWorkflow = async (data: IWorkflow): Promise<IWorkflow | null> => {
    const uniqueID = uid(25);
    setLoading(true);
    setIsSuccess(false);
    window?.electron?.send(MESSAGE.CREATE_WORKFLOW, {
      data,
      requestId: uniqueID,
    });

    return new Promise<IWorkflow | null>((resolve) => {
      let unsubscribe: (() => void) | undefined;
      const handler = (_event: any, payload: any) => {
        const { requestId, data, error } = payload;
        if (requestId !== uniqueID) return;
        unsubscribe?.();
        setLoading(false);
        if (error) {
          setIsSuccess(false);
          message?.error(error);
          resolve(null);
        } else {
          setIsSuccess(true);
          dispatch(actSaveCreateWorkflow(data));
          resolve(data);
        }
      };
      unsubscribe = window?.electron?.on(MESSAGE.CREATE_WORKFLOW_RES, handler);
    });
  };

  return { createWorkflow, loading, isSuccess };
};

const useExportWorkflow = () => {
  const { translate } = useTranslation();
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.EXPORT_WORKFLOW,
    MESSAGE.EXPORT_WORKFLOW_RES,
    {
      onSuccess: () => message.success(translate("hook.exportDataDone")),
      onError: (error) => message?.error(error),
    },
  );

  const exportWorkflow = ({
    folderPath,
    fileName,
    listWorkflowId,
  }: {
    folderPath: string;
    fileName: string;
    listWorkflowId?: number[];
  }) => execute({ folderPath, fileName, listWorkflowId });

  return { loading, isSuccess, exportWorkflow };
};

const useImportWorkflow = () => {
  const { translate } = useTranslation();
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.IMPORT_WORKFLOW,
    MESSAGE.IMPORT_WORKFLOW_RES,
    {
      onSuccess: ({ error }: any) => {
        if (error) {
          message?.error(error);
        } else {
          message.success(translate("hook.importDataDone"));
        }
      },
    },
  );

  const importWorkflow = (listFilePath: string[]) => execute({ listFilePath });

  return { loading, isSuccess, importWorkflow };
};

const useGetWorkflowOutput = () => {
  const [outputs, setOutputs] = useState<IWorkflowOutputView[]>([]);
  const { execute, loading } = useIpcAction(
    MESSAGE.GET_WORKFLOW_OUTPUT,
    MESSAGE.GET_WORKFLOW_OUTPUT_RES,
    {
      onSuccess: ({ data }: { data: IWorkflowOutputView[] }) => {
        setOutputs(data || []);
      },
    },
  );

  const getWorkflowOutput = (workflowId: number, campaignId: number) => {
    setOutputs([]);
    execute({ workflowId, campaignId });
  };

  const clearOutputs = () => setOutputs([]);

  return { getWorkflowOutput, clearOutputs, outputs, loading };
};

export {
  useGetListWorkflow,
  useGetWorkflowStats,
  useGetWorkflowOutput,
  useGetOneWorkflow,
  useDeleteWorkflow,
  useUpdateWorkflow,
  useCreateWorkflow,
  useExportWorkflow,
  useImportWorkflow,
};
