import { App, message } from "antd";
import { MESSAGE } from "@/electron/constant";
import type {
  IpcExportDatabasePayload,
  IpcImportDatabasePayload,
} from "@/electron/ipcTypes";
import { useIpcAction } from "./useIpcAction";
import { useTranslation } from "./useTranslation";

const useExportDatabase = () => {
  const { translate } = useTranslation();
  const { execute: exportDatabase, loading } =
    useIpcAction<IpcExportDatabasePayload>(
      MESSAGE.EXPORT_DATABASE,
      MESSAGE.EXPORT_DATABASE_RES,
      {
        onSuccess: () => message.success(translate("hook.exportDataDone")),
        onError: (error) => message.error(error),
      },
    );
  return { loading, exportDatabase };
};

const useImportDatabase = () => {
  const { notification } = App.useApp();
  const { translate } = useTranslation();
  const { execute: importDatabase, loading } =
    useIpcAction<IpcImportDatabasePayload>(
      MESSAGE.IMPORT_DATABASE,
      MESSAGE.IMPORT_DATABASE_RES,
      {
        onSuccess: () =>
          notification.success({
            title: translate("hook.syncDataDone"),
            duration: 15,
          }),
        onError: (error) => message.error(error),
      },
    );
  return { loading, importDatabase };
};

export { useExportDatabase, useImportDatabase };
