import { MESSAGE, RESPONSE_CODE } from "@/electron/constant";
import { browserDownloader } from "@/electron/service/browserDownloader";
import { clearFolderStatisticCache } from "@/electron/service/file";
import { ensureBaseProfile } from "@/electron/simulator/workflowRunner/baseBrowser";
import { logEveryWhere } from "@/electron/service/util";
import { onIpc } from "./helpers";
import type { IpcDownloadBrowserPayload } from "@/electron/ipcTypes";

let isDownloading = false;

export const browserController = () => {
  onIpc(
    MESSAGE.CHECK_BROWSER_INSTALLED,
    MESSAGE.CHECK_BROWSER_INSTALLED_RES,
    async (event) => {
      event.reply(MESSAGE.CHECK_BROWSER_INSTALLED_RES, {
        isAvailable: browserDownloader.isChromiumInstalled(),
        isDownloading,
      });
    },
  );

  onIpc<IpcDownloadBrowserPayload>(
    MESSAGE.DOWNLOAD_BROWSER,
    MESSAGE.DOWNLOAD_BROWSER_RES,
    async (event) => {
      // the running download already sends its progress to the UI
      if (isDownloading) {
        return;
      }

      const isInstalled = browserDownloader.isChromiumInstalled();
      if (isInstalled) {
        event.reply(MESSAGE.DOWNLOAD_BROWSER_RES, {
          isDone: true,
          code: RESPONSE_CODE.OBJECT_EXISTED,
          isAvailable: true,
        });
        return;
      }

      const callback = (downloadedBytes: number, totalBytes: number) => {
        event.reply(MESSAGE.DOWNLOAD_BROWSER_RES, {
          data: { downloadedBytes, totalBytes },
          isDone: false,
        });
      };

      let isAvailable = false;
      isDownloading = true;
      try {
        isAvailable = await browserDownloader.downloadChromium(callback);
        if (isAvailable) {
          await ensureBaseProfile();
          clearFolderStatisticCache(); // so the Dashboard shows the new browser
        }
      } catch (err: any) {
        logEveryWhere({ message: `download browser error: ${err?.message}` });
      }
      isDownloading = false;

      event.reply(MESSAGE.DOWNLOAD_BROWSER_RES, {
        isDone: true,
        isAvailable,
      });
    },
  );
};
