import { ipcMain, BrowserWindow } from "electron";
import { preferenceService } from "@/electron/service/preference";
import { browserDownloader } from "@/electron/service/browserDownloader";
import { MESSAGE, RESPONSE_CODE, DEFAULT_MCP_PORT } from "@/electron/constant";
import { IpcUpdatePreferencePayload } from "@/electron/ipcTypes";
import type { IPreference } from "@/electron/type";
import { keeperMcpServer } from "@/electron/mcpServer/index";
import { logEveryWhere } from "@/electron/service/util";
import { claudeCliAuth } from "@/electron/agentCore/claudeCli/claudeCliAuth";
import { codexCliAuth } from "@/electron/agentCore/codexCli/codexCliAuth";
import { agentTaskDispatcher } from "@/electron/service/agentTaskDispatcher";
import { agentTaskExecutor } from "@/electron/service/agentTaskExecutor";
import {
  DEFAULT_MAX_CONCURRENT_WORKFLOWS,
  getDefaultMaxBrowsers,
} from "@/electron/service/limit/appLimits";
import { onIpc } from "./helpers";
import { recreateAllAgents } from "./appAgent";

// stops first, so a new port is used at once
const applyMcpServer = async (preference: IPreference | null) => {
  await keeperMcpServer.stop();
  if (preference?.isMcpServerOn) {
    await keeperMcpServer.start(preference.mcpServerPort || DEFAULT_MCP_PORT);
  }
};

export const perferenceController = () => {
  ipcMain.on(MESSAGE.INIT_PREFERENCE, async (_event, _payload) => {
    const [preference] = await preferenceService.getOnePreference();

    if (!preference || !preference?.maxConcurrentWorkflows) {
      await preferenceService.updatePreference({
        nodeBlackList: preference?.nodeBlackList || [],
        maxConcurrentWorkflows: DEFAULT_MAX_CONCURRENT_WORKFLOWS,
        maxLogAge: preference?.maxLogAge || 15,
        maxHistoryLogAge: preference?.maxHistoryLogAge || 30,
      });
    }
  });

  onIpc(
    MESSAGE.GET_ONE_PREFERENCE,
    MESSAGE.GET_ONE_PREFERENCE_RES,
    async (event, _payload) => {
      const [res] = await preferenceService.getOnePreference();

      event.reply(MESSAGE.GET_ONE_PREFERENCE_RES, {
        data: {
          ...res,
          isChromeDownloaded: browserDownloader.isChromiumInstalled(),
          defaultMaxBrowsers: getDefaultMaxBrowsers(),
        },
      });
    },
  );

  onIpc<IpcUpdatePreferencePayload>(
    MESSAGE.UPDATE_PREFERENCE,
    MESSAGE.UPDATE_PREFERENCE_RES,
    async (event, payload) => {
      const { requestId, data, recreateAgents } = payload;
      const [res, err] = await preferenceService.updatePreference(data);
      if (err) {
        event.reply(MESSAGE.UPDATE_PREFERENCE_RES, {
          error: err?.message || "Failed to update preference",
          code: RESPONSE_CODE.DUPLICATE_ERROR,
          requestId,
        });
        return;
      }

      event.reply(MESSAGE.UPDATE_PREFERENCE_RES, {
        data: {
          ...res,
          isChromeDownloaded: browserDownloader.isChromiumInstalled(),
          defaultMaxBrowsers: getDefaultMaxBrowsers(),
        },
        requestId,
      });

      if (recreateAgents) {
        recreateAllAgents();
      }

      // other settings, like Telegram, must not stop the MCP server
      const isMcpChanged =
        data?.isMcpServerOn !== undefined || data?.mcpServerPort !== undefined;
      if (isMcpChanged) {
        applyMcpServer(res).catch((err) => {
          logEveryWhere({
            message: `Failed to start or stop Keeper MCP server: ${err?.message}`,
          });
        });
      }

      if (data?.isScreenCaptureProtectionOn !== undefined) {
        const enabled = Boolean(res?.isScreenCaptureProtectionOn);
        for (const win of BrowserWindow.getAllWindows()) {
          win.setContentProtection(enabled);
        }
      }

      if (data?.isStopAllAgentTask !== undefined) {
        if (res?.isStopAllAgentTask) {
          agentTaskExecutor.cancelAllRunningTasks();
        } else {
          agentTaskDispatcher.dispatch();
        }
      }
    },
  );

  onIpc(
    MESSAGE.CHECK_CLAUDE_CLI_AVAILABLE,
    MESSAGE.CHECK_CLAUDE_CLI_AVAILABLE_RES,
    async (event, payload) => {
      event.reply(MESSAGE.CHECK_CLAUDE_CLI_AVAILABLE_RES, {
        data: claudeCliAuth.isAvailable(),
        requestId: payload?.requestId,
      });
    },
  );

  onIpc(
    MESSAGE.CHECK_CODEX_CLI_AVAILABLE,
    MESSAGE.CHECK_CODEX_CLI_AVAILABLE_RES,
    async (event, payload) => {
      event.reply(MESSAGE.CHECK_CODEX_CLI_AVAILABLE_RES, {
        data: codexCliAuth.isAvailable(),
        requestId: payload?.requestId,
      });
    },
  );
};

export const applyScreenCaptureProtection = async (
  targetWindow?: BrowserWindow,
) => {
  try {
    const [preference] = await preferenceService.getOnePreference();
    const enabled = Boolean(preference?.isScreenCaptureProtectionOn);
    const windows = targetWindow
      ? [targetWindow]
      : BrowserWindow.getAllWindows();
    for (const win of windows) {
      win.setContentProtection(enabled);
    }
  } catch (err: any) {
    logEveryWhere({
      message: `Failed to apply screen capture protection: ${err?.message}`,
    });
  }
};
