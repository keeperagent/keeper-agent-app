import os from "os";
import type { IPreference } from "@/electron/type";

const GB = 1024 ** 3;
const RAM_FOR_SYSTEM_GB = 6;
const RAM_PER_BROWSER_GB = 0.5;
const MIN_DEFAULT_BROWSERS = 2;
const MAX_DEFAULT_BROWSERS = 30;
export const DEFAULT_MAX_CONCURRENT_WORKFLOWS = 10;
export const DEFAULT_MAX_BACKGROUND_AGENTS = 5;

export const getDefaultMaxBrowsers = (): number => {
  const freeRam = os.totalmem() / GB - RAM_FOR_SYSTEM_GB;
  const numberOfBrowser = Math.floor(freeRam / RAM_PER_BROWSER_GB);
  return Math.min(
    MAX_DEFAULT_BROWSERS,
    Math.max(MIN_DEFAULT_BROWSERS, numberOfBrowser),
  );
};

export type IAppLimits = {
  maxBrowsers: number;
  maxConcurrentWorkflows: number; // workflow runs at once
  maxBackgroundAgents: number; // agent tasks and agent steps of pipelines
};

const toLimits = (preference: IPreference | null): IAppLimits => ({
  maxBrowsers: preference?.maxBrowsers || getDefaultMaxBrowsers(),
  maxConcurrentWorkflows:
    preference?.maxConcurrentWorkflows || DEFAULT_MAX_CONCURRENT_WORKFLOWS,
  maxBackgroundAgents:
    preference?.maxBackgroundAgents || DEFAULT_MAX_BACKGROUND_AGENTS,
});

let appLimits = toLimits(null);
const listListener: (() => void)[] = [];

export const getAppLimits = (): IAppLimits => appLimits;

// called when the app starts and after each change of the settings
export const applyAppLimits = (preference: IPreference | null) => {
  appLimits = toLimits(preference);
  listListener.forEach((listener) => listener());
};

export const onAppLimitsChanged = (listener: () => void) => {
  listListener.push(listener);
};
