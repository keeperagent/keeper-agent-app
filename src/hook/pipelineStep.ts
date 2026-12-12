import { message } from "antd";
import { MESSAGE } from "@/electron/constant";
import type { IpcUpdateStepPayload } from "@/electron/ipcTypes";
import { useIpcAction } from "./useIpcAction";

const useUpdateStep = () => {
  const { execute, loading, isSuccess } = useIpcAction<IpcUpdateStepPayload>(
    MESSAGE.UPDATE_STEP,
    MESSAGE.UPDATE_STEP_RES,
    {
      onError: (error) => message.error(error),
    },
  );
  const updateStep = (payload: IpcUpdateStepPayload) => execute(payload);
  return { updateStep, loading, isSuccess };
};

const useDeleteStep = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.DELETE_STEP,
    MESSAGE.DELETE_STEP_RES,
    {
      onError: (error) => message.error(error),
    },
  );
  const deleteStep = (listId: number[]) => execute({ data: listId });
  return { deleteStep, loading, isSuccess };
};

export { useUpdateStep, useDeleteStep };
