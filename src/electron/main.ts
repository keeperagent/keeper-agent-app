import { app, BrowserWindow, net, protocol, nativeImage } from "electron";
import path from "path";
import fs from "fs";
import { pathToFileURL } from "node:url";
import { FILE_PROTOCOL_NAME, TOKEN_LOGO_URL } from "./constant";
import { runMainProcess } from "./mainProcess";
import { dbReady, db } from "./database";
import { createFolderIfNotExist } from "./service/init";
import { getTokenLogo } from "./service/tokenLogo";
import {
  registerDeeplink,
  handleDeeplinkMacOS,
  handleDeeplinkWindow,
} from "./service/deeplink";
import { masterPasswordManager } from "./service/masterPassword";
import { encryptKeyCache } from "./service/encryptKeyCache";
import { cleanupAllAgentSessions } from "./controller/appAgent";
import { browserSessionManager } from "./workflowAgent/browser/browserSessionManager";
import { applyScreenCaptureProtection } from "./controller/preference";
import { parseWindowsPath, parseUnixPath } from "./util";

const devIconPath = path.join(app.getAppPath(), "src", "asset", "appIcon.ico");
let mainWindow: BrowserWindow | null = null;

app.commandLine.appendSwitch("disable-renderer-backgrounding");
app.setName("Keeper Agent");
protocol.registerSchemesAsPrivileged([
  {
    scheme: FILE_PROTOCOL_NAME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

const installDevExtensions = async () => {
  const {
    installExtension,
    REDUX_DEVTOOLS,
  } = require("electron-devtools-installer");

  installExtension([REDUX_DEVTOOLS])
    .then((exts: any) =>
      console.log(
        `Added Extension: ${[exts]
          .flat()
          .map((ext: any) => ext?.name)
          .join(", ")}`,
      ),
    )
    .catch((err: any) => console.log("An error occurred: ", err?.message));
};

const createWindow = async () => {
  if (!app.isPackaged) {
    await installDevExtensions();
  }

  mainWindow = new BrowserWindow({
    icon: app.isPackaged ? undefined : devIconPath,
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, "../preload/index.js"),
      nodeIntegration: false,
      devTools: true,
      spellcheck: false,
      sandbox: true,
    },
  });

  mainWindow.maximize();

  const isDev = !app.isPackaged;
  if (isDev) {
    await mainWindow.loadURL("http://localhost:4000");
  } else {
    const indexPath = path.join(app.getAppPath(), "build", "index.html");
    await mainWindow.loadFile(indexPath);
  }
};

app.on("ready", async () => {
  if (!app.isPackaged && process.platform === "darwin") {
    try {
      const dockIcon = nativeImage.createFromPath(devIconPath);
      if (!dockIcon.isEmpty()) {
        app.dock?.setIcon(dockIcon);
      }
    } catch {}
  }

  // Register protocol to support file.
  protocol.handle(FILE_PROTOCOL_NAME, async (request) => {
    try {
      if (request.url.startsWith(TOKEN_LOGO_URL)) {
        const [chainKey = "", tokenAddress = ""] = request.url
          .slice(TOKEN_LOGO_URL.length)
          .split("/");
        const logo = await getTokenLogo(chainKey, tokenAddress);
        if (!logo) {
          return new Response(null, { status: 404 });
        }
        return new Response(new Uint8Array(logo.data), {
          headers: {
            "Content-Type": logo.contentType,
            "X-Content-Type-Options": "nosniff",
          },
        });
      }

      const rawPath = request.url.slice(`${FILE_PROTOCOL_NAME}://`.length);
      const filePath = path.normalize(
        process.platform === "win32"
          ? parseWindowsPath(rawPath)
          : parseUnixPath(rawPath),
      );

      if (!fs.existsSync(filePath)) {
        return new Response(null, { status: 404 });
      }

      const resolved = fs.realpathSync.native(filePath);
      const base = fs.realpathSync.native(app.getPath("userData"));
      const relative = path.relative(base, resolved);
      if (relative.startsWith("..") || path.isAbsolute(relative)) {
        return new Response(null, { status: 403 });
      }

      return net.fetch(pathToFileURL(resolved).toString());
    } catch {
      return new Response(null, { status: 404 });
    }
  });

  // Only create window after database is fully loaded (avoids sqlite3 load-order / crash issues).
  await dbReady;
  createFolderIfNotExist();
  // Only once, not in createWindow(): on a Mac the window can be closed and opened again
  // while the app still runs. A second start would handle every click twice
  runMainProcess();
  await createWindow();
  registerDeeplink();
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("will-quit", async () => {
  encryptKeyCache.clear();
  masterPasswordManager.clearMasterPassword();
  await cleanupAllAgentSessions();
  await browserSessionManager.closeAll().catch(() => {});
  try {
    await db.close();
  } catch {}
});

app.on("activate", async () => {
  // On macOS it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    await createWindow();
  }
});

handleDeeplinkMacOS();
handleDeeplinkWindow();

app.on("browser-window-created", (_event, win) => {
  applyScreenCaptureProtection(win);
});
// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.

const sendToRenderer = (channel: string, ...args: any[]) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, ...args);
  }
};

export { mainWindow, createWindow, sendToRenderer };
