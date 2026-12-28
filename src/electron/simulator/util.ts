import path from "path";
import fs from "fs-extra";
import { exec } from "child_process";
import { promisify } from "util";
import { Page, BrowserContext } from "playwright-core";
import { executeInSandbox } from "@/electron/simulator/sandbox";
import { app, screen } from "electron";
import _ from "lodash";
import { AxiosProxyConfig } from "axios";
import { logEveryWhere } from "@/electron/service/util";
import type { ISlot } from "@/electron/service/limit/slotPool";
import { DEFAULT_EXTENSION_TIMEOUT, TEMP_PROFILE_FOLDER } from "./constant";
import { getNodeContext, waitWithSignal } from "./nodeContext";
import {
  BASE_PROFILE_FOLDER,
  PROFILE_FOLDER,
  COMPARISION_EXPRESSION,
} from "@/electron/constant";
import {
  IStaticProxy,
  IWorkflowVariable,
  INodeConfig,
  ISkipSetting,
  WorkflowVariableSourceType,
} from "@/electron/type";

const CLOSE_BROWSER_TIMEOUT_MS = 10_000;

export interface ISimulator {
  slot?: ISlot; // its place in BrowserSlotPool, given back when the browser closes
  browser: BrowserContext | null;
  listPage: Page[];
  currentPageIndex: number | null;
  isCreateNewFolder: boolean; // is profile is created with new folder
  browserProcessId: number | null;
  isFromPreviousJob?: boolean; // handed over by the previous step of the pipeline
  tempProfileName?: string; // profile folder made only for this browser, removed when it is closed
}

// 1. rm deletes the folder of this browser, with everything in it
// 2. rmdir deletes the folder of the run, but only when it is empty
export const removeTempProfile = async (profileName: string): Promise<void> => {
  try {
    const tempFolder = getProfilePath(profileName);
    await fs.rm(tempFolder, { recursive: true, force: true, maxRetries: 3 });
    await fs.rmdir(path.dirname(tempFolder)).catch(() => {});
  } catch (err: any) {
    logEveryWhere({ message: `removeTempProfile() error: ${err?.message}` });
  }
};

export const removeAllTempProfile = async (): Promise<void> => {
  try {
    await fs.rm(getProfilePath(TEMP_PROFILE_FOLDER), {
      recursive: true,
      force: true,
      maxRetries: 3,
    });
  } catch (err: any) {
    logEveryWhere({ message: `removeAllTempProfile() error: ${err?.message}` });
  }
};

// a browser that does not close in time is killed, so Stop never waits for it
export const safeCloseSimulator = async (
  simulator: ISimulator,
): Promise<void> => {
  try {
    await sendWithTimeout(simulator.browser?.close(), CLOSE_BROWSER_TIMEOUT_MS);
  } catch {
    if (simulator.browserProcessId) {
      try {
        const execAsync = promisify(exec);
        const killCommand =
          process.platform === "win32"
            ? `taskkill /F /PID ${simulator.browserProcessId}`
            : `kill -9 ${simulator.browserProcessId}`;
        await execAsync(killCommand);
      } catch {}
    }
  }
  simulator.slot?.release();
  if (simulator.tempProfileName) {
    await removeTempProfile(simulator.tempProfileName);
  }
};

export const getProfilePath = (profileName: string) =>
  `${app.getPath("userData")}/${PROFILE_FOLDER}/${profileName}`;

export const getBaseProfilePath = () =>
  `${app.getPath("userData")}/${PROFILE_FOLDER}/${BASE_PROFILE_FOLDER}`;

// every browser of every run gets its own folder, so no run can delete the folder of another one
export const getTempProfileName = (runId: string, browserId: string) =>
  `${TEMP_PROFILE_FOLDER}/${runId}/${browserId}`;

// inside a node it throws as soon as the node is stopped
export const sleep = async (millisecond: number): Promise<void> => {
  await waitWithSignal(millisecond, getNodeContext()?.signal);
};

export const buildAxiosProxy = (
  proxy: IStaticProxy | undefined,
  isUseProxy: boolean,
): AxiosProxyConfig | undefined => {
  if (!isUseProxy || !proxy?.ip || !proxy?.port) {
    return undefined;
  }
  const proxyConfig: AxiosProxyConfig = {
    host: proxy.ip,
    port: proxy.port,
    protocol: proxy.protocol?.toLowerCase() || "http",
  };
  if (proxy.username && proxy.password) {
    proxyConfig.auth = { username: proxy.username, password: proxy.password };
  }
  return proxyConfig;
};

/**
 * Replaces every {{NAME}} in the text with its value, but does not look for {{...}} inside the value.
 * Example: a node has the text "The page says: {{PAGE_TEXT}}", and a bad website contains the text
 * "{{WALLET_PRIVATE_KEY}}". The result is "The page says: {{WALLET_PRIVATE_KEY}}", not the real key
 */
const replaceVariables = (
  text: string,
  getValue: (variableName: string) => any,
): string => {
  return String(text || "").replace(
    /\{\{([^{}]+)\}\}/g,
    (placeholder, variableName) => {
      const value = getValue(variableName);
      return value === undefined ? placeholder : String(value);
    },
  );
};

const findVariableValue = (
  listVariable: IWorkflowVariable[],
  variableName: string,
): any => {
  const variable = _.find(listVariable, { variable: variableName });
  if (!variable) {
    return undefined;
  }
  return _.isNil(variable.value) ? "" : variable.value;
};

export const getActualValue = (
  value: string,
  listVariable: IWorkflowVariable[],
): string => {
  return replaceVariables(value, (variableName) => {
    if (getNodeContext()?.mapSecret.has(variableName)) {
      throw new Error(
        `${variableName} is a wallet secret, it can only be used in a private key or seed phrase field`,
      );
    }
    return findVariableValue(listVariable, variableName);
  });
};

// Only for the fields that hold a key: private key, seed phrase, and saving to an encrypted table
export const getSecretValue = (
  value: string,
  listVariable: IWorkflowVariable[],
): string => {
  const mapSecret = getNodeContext()?.mapSecret;
  return replaceVariables(value, (variableName) => {
    const secret = mapSecret?.get(variableName);
    return secret === undefined
      ? findVariableValue(listVariable, variableName)
      : secret;
  });
};

// saves a key that a node found or generated. It must not get into the list of variables
export const saveSecret = (
  variableName: string | undefined,
  value: string | null | undefined,
) => {
  if (variableName) {
    getNodeContext()?.mapSecret.set(variableName, value || "");
  }
};

// "bad key 0x4c08…" → "bad key [hidden]", for the seed phrases and private keys of this run
export const hideSecretsInError = (error: any) => {
  getNodeContext()?.mapSecret.forEach((secret) => {
    if (secret && error?.message?.includes(secret)) {
      error.message = error.message.replaceAll(secret, "[hidden]");
    }
  });
};

// returns a new list: a rerun starts again with the old one
export const updateVariable = (
  listVariable: IWorkflowVariable[],
  variable: IWorkflowVariable,
): IWorkflowVariable[] => {
  const newListVariable = [...listVariable];
  // a secret stays a secret when a node gives it a new value
  if (getNodeContext()?.mapSecret.has(variable?.variable || "")) {
    saveSecret(variable.variable, String(variable.value || ""));
    return newListVariable;
  }

  const oldVariable = _.find(newListVariable, {
    variable: variable?.variable,
  });
  if (oldVariable) {
    const newVariable: IWorkflowVariable = {
      ...oldVariable,
      value: variable?.value,
      sourceType: WorkflowVariableSourceType.OTHER_WORKFLOW,
      isSecret: oldVariable.isSecret || variable?.isSecret,
    };
    const indexOfVariable = _.findIndex(newListVariable, {
      variable: variable?.variable,
    });
    newListVariable.splice(indexOfVariable, 1, newVariable);
  } else {
    newListVariable.push({
      value: variable?.value,
      variable: variable?.variable!,
      sourceType: WorkflowVariableSourceType.OTHER_WORKFLOW,
      isSecret: variable?.isSecret,
    });
  }

  return newListVariable;
};

export const calculateWindowPositions = (
  screenWidth: number,
  screenHeight: number,
  pageWidth: number,
  pageHeight: number,
  totalScreen: number,
): { [threadID: string]: { x: number; y: number } } => {
  if (pageWidth > screenWidth) {
    pageWidth = screenWidth;
  }
  if (pageHeight > screenHeight) {
    pageHeight = screenHeight;
  }

  let extraYOffset = 40;
  let yOffset = pageHeight;

  const numberOfColumn = Math.floor(screenWidth / pageWidth);
  const numberOfRow = Math.ceil(totalScreen / numberOfColumn);
  let isFitScreen = true; // is all window fit to screen or not
  if ((pageHeight + extraYOffset) * numberOfRow > screenHeight) {
    isFitScreen = false;
    extraYOffset = 0;
    yOffset = Math.round(screenHeight / numberOfRow); // dont use @pageHeight to calculate y offet
  }

  const positions: { [threadID: string]: { x: number; y: number } } = {};
  let x = 0;
  let y = 0;

  for (let i = 0; i < totalScreen; i++) {
    positions[i] = {
      x,
      y,
    };

    if ((i + 1) % numberOfColumn === 0) {
      x = 0;

      if (isFitScreen) {
        y += pageHeight + 40;
      } else {
        y += yOffset;
      }
    } else {
      x += pageWidth;
    }
  }

  return positions;
};

export const getDeviceSize = () => {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.size;
  return { width, height };
};

const checkShouldSkipNode = (
  listVariable: IWorkflowVariable[],
  skipSetting?: ISkipSetting,
): [boolean, Error | null] => {
  if (!skipSetting || !skipSetting?.isSkip) {
    return [false, null];
  }

  let { leftSide = "", condition, rightSide = "" } = skipSetting;
  if (!condition) {
    return [false, Error("missing config condition")];
  }

  leftSide = getActualValue(leftSide, listVariable);
  rightSide = getActualValue(rightSide, listVariable);

  let isConditionSuccess = false;
  if (condition === COMPARISION_EXPRESSION.EQUAL) {
    if (leftSide === rightSide) {
      isConditionSuccess = true;
    }
  } else if (condition === COMPARISION_EXPRESSION.LARGER) {
    if (Number(leftSide) > Number(rightSide)) {
      isConditionSuccess = true;
    }
  } else if (condition === COMPARISION_EXPRESSION.SMALLER) {
    if (Number(leftSide) < Number(rightSide)) {
      isConditionSuccess = true;
    }
  } else if (condition === COMPARISION_EXPRESSION.NOT_EQUAL) {
    if (leftSide !== rightSide) {
      isConditionSuccess = true;
    }
  }

  return [isConditionSuccess, null];
};
export const processSkipSetting = (
  config: INodeConfig,
  listVariable: IWorkflowVariable[],
): boolean => {
  const { skipSetting } = config;
  const [shouldSkip, error] = checkShouldSkipNode(listVariable, skipSetting);
  if (error) {
    throw error;
  }

  return shouldSkip;
};

export const waitAndClickText = async (
  text: string,
  page?: Page,
  elementTag?: string,
): Promise<boolean> => {
  const startTime = Date.now();
  while (true) {
    if (Date.now() - startTime > DEFAULT_EXTENSION_TIMEOUT) {
      return false;
    }

    const isFound = await page?.evaluate(
      ({
        text,
        elementTag,
      }: {
        text: string;
        elementTag: string | undefined;
      }) => {
        const buttons = Array.from(
          document.querySelectorAll(elementTag || "button"),
        );
        const button = buttons.find(
          (button) => (button as HTMLElement)?.innerText === text,
        );
        if (button) {
          (button as HTMLElement)?.click();
          return true;
        }

        return false;
      },
      { text, elementTag },
    );

    if (!isFound) {
      await sleep(500);
      continue;
    }

    await sleep(500);
    return true;
  }
};

export const waitTextAppear = async (text: string, page?: Page) => {
  const startTime = Date.now();
  while (true) {
    if (Date.now() - startTime > DEFAULT_EXTENSION_TIMEOUT * 3) {
      return;
    }

    const isFound = await page?.evaluate((text) => {
      const buttons = Array.from(document.querySelectorAll("button"));
      const button = buttons.find((button) =>
        button?.innerText?.includes(text),
      );
      if (button) {
        return true;
      }

      return false;
    }, text);

    if (!isFound) {
      await sleep(500);
      continue;
    }

    await sleep(500);
    break;
  }
};

export const sendWithTimeout = async (
  funcPromise: Promise<any> | undefined,
  timeout: number,
): Promise<any> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error("Timeout")), timeout);
  });

  try {
    return await Promise.race([funcPromise, timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
};

export const executeCodeWithVariable = async (
  code: string,
  listVariable: IWorkflowVariable[],
  timeout?: number,
): Promise<[any, Error | null]> => {
  const variables = listVariable
    .filter((variable) => variable?.variable)
    .map((variable) => {
      let value: any = "";
      try {
        value = JSON.parse(variable?.value);
      } catch {
        value = variable?.value;
      }
      return { name: variable.variable!, value };
    });

  let [result, err] = await executeInSandbox(code, variables, { timeout });
  if (err) {
    return [null, err];
  }

  if (typeof result === "object") {
    result = JSON.stringify(result, null, 4);
  } else if (result === "undefined" || result === "null") {
    result = String(null);
  }

  return [result, null];
};
