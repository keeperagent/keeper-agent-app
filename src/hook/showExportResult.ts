import { message } from "antd";

// lockedCount: items that stay encrypted in the file because the key can't open them
export const showExportResult = (
  payload: any,
  translate: (key: string) => string,
) => {
  const lockedCount = payload?.data?.lockedCount || 0;
  if (lockedCount > 0) {
    message.warning(
      `${translate("hook.exportDataDone")}. ${lockedCount} ${translate("hook.exportStillEncrypted")}`,
      8,
    );
    return;
  }
  message.success(translate("hook.exportDataDone"));
};
