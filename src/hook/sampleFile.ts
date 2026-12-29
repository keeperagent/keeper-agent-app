import { message } from "antd";
import { MESSAGE } from "@/electron/constant";
import type { IpcCreateSampleFilePayload } from "@/electron/ipcTypes";
import { useTranslation } from "./useTranslation";
import { useChooseFolder } from "./dialog";
import { useIpcAction } from "./useIpcAction";

// the import form and the help window both listen, the key keeps it to one message
const MESSAGE_KEY = "sample-file";

const useCreateSampleFile = () => {
  const { translate } = useTranslation();
  const { chooseFolder } = useChooseFolder();
  const { execute, loading } = useIpcAction<IpcCreateSampleFilePayload>(
    MESSAGE.CREATE_SAMPLE_FILE,
    MESSAGE.CREATE_SAMPLE_FILE_RES,
    {
      onSuccess: (payload) =>
        message.success({
          key: MESSAGE_KEY,
          content: `${translate("hook.sampleFileSaved")} ${payload?.data?.fileName}`,
        }),
      onError: (error) => message.error({ key: MESSAGE_KEY, content: error }),
    },
  );

  // type: SAMPLE_FILE_TYPE, groupId: use the columns of this resource group
  const createSampleFile = async (type: string, groupId?: number) => {
    const folderPath = await chooseFolder();
    if (!folderPath) {
      return;
    }
    execute({ folderPath, type, groupId });
  };

  return { createSampleFile, loading };
};

export { useCreateSampleFile };
