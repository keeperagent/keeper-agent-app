import _ from "lodash";
import { redact } from "@keeperagent/crypto-key-guard";
import {
  IWorkflowOutputConfig,
  IWorkflowOutputs,
  IWorkflowOutputView,
  IWorkflowVariable,
  WorkflowOutputMode,
  WorkflowVariableSourceType,
} from "@/electron/type";
import { NODE_TYPE, WALLET_VARIABLE } from "@/electron/constant";
import { getActualValue } from "@/electron/simulator/util";

const PROFILE_OWNED_VARIABLE_NAMES = new Set<string>(
  Object.values(WALLET_VARIABLE),
);

const MAX_LINES_IN_VIEW = 500;

type IProfileValues = { [variableName: string]: string };
type IProfileEntry = { profileId: string; value: string };

// outputs configured on the End node of a saved workflow (workflow.data is the graph JSON)
const getOutputConfigsFromWorkflowData = (
  workflowData?: string,
): IWorkflowOutputConfig[] => {
  if (!workflowData) {
    return [];
  }
  try {
    const parsedData = JSON.parse(workflowData);
    const endNode = (parsedData?.nodes || []).find(
      (node: any) => node?.type === NODE_TYPE.END_NODE,
    );
    return endNode?.data?.config?.outputs || [];
  } catch {
    return [];
  }
};

// value of every output for ONE profile, taken from that profile's variables
const resolveProfileOutputs = (
  listOutputConfig: IWorkflowOutputConfig[],
  listVariable: IWorkflowVariable[],
): IProfileValues => {
  const mapValue: IProfileValues = {};
  listOutputConfig.forEach((config: IWorkflowOutputConfig) => {
    if (!config.name) {
      return;
    }

    const actualText = getActualValue(config.value || "", listVariable || []);
    if (actualText) {
      mapValue[config.name] = actualText;
    }
  });
  return mapValue;
};

const compareProfileId = (profileIdA: string, profileIdB: string): number => {
  const numberA = Number(profileIdA);
  const numberB = Number(profileIdB);
  if (!Number.isNaN(numberA) && !Number.isNaN(numberB)) {
    return numberA - numberB;
  }
  return profileIdA.localeCompare(profileIdB);
};

// the profiles that produced this variable, in profile order
const getEntries = (
  result: IWorkflowOutputs,
  variableName: string,
): IProfileEntry[] => {
  return Object.keys(result.profileValues)
    .sort(compareProfileId)
    .map((profileId: string) => ({
      profileId,
      value: result.profileValues[profileId]?.[variableName],
    }))
    .filter((entry) => Boolean(entry.value));
};

// the outputs of one finished run, or null when no profile produced a value
const buildWorkflowOutputs = (
  listOutputConfig: IWorkflowOutputConfig[],
  mapProfileValue: Map<string, IProfileValues>,
): IWorkflowOutputs | null => {
  if (mapProfileValue.size === 0) {
    return null;
  }
  return {
    configs: listOutputConfig,
    finishedAt: Date.now(),
    profileValues: Object.fromEntries(mapProfileValue),
  };
};

// lost outputs that the workflow uses: running it would silently give every profile an empty value
const getLostVariableNamesUsed = (
  workflowData: string | undefined,
  scheduleId: number,
): string[] => {
  return workflowOutputStore
    .getLostVariableNames(scheduleId)
    .filter(
      (variableName: string) =>
        !PROFILE_OWNED_VARIABLE_NAMES.has(variableName) &&
        (workflowData || "").includes(`{{${variableName}}}`),
    );
};

// Put earlier outputs into a profile's variables. They override global + workflow config, but
// never data that belongs to the profile itself (wallet, resources, campaign columns, values
// carried from the previous workflow).
const applyPreviousOutputs = (
  listVariable: IWorkflowVariable[],
  scheduleId: number,
  profileId?: number | string,
): IWorkflowVariable[] => {
  const listOutputVariable = workflowOutputStore.getVariables(
    scheduleId,
    profileId,
  );
  if (listOutputVariable.length === 0) {
    return listVariable;
  }

  const result = [...listVariable];
  listOutputVariable.forEach((outputVariable: IWorkflowVariable) => {
    const existedIndex = result.findIndex(
      (variable: IWorkflowVariable) =>
        variable?.variable === outputVariable.variable,
    );
    if (existedIndex === -1) {
      result.push(outputVariable);
    } else if (
      result[existedIndex].sourceType !==
      WorkflowVariableSourceType.OTHER_WORKFLOW
    ) {
      result[existedIndex] = { ...result[existedIndex], ...outputVariable };
    }
  });
  return _.sortBy(result, (variable: IWorkflowVariable) => variable?.variable);
};

// what "View output" shows
const toOutputViews = (
  result: IWorkflowOutputs | null | undefined,
): IWorkflowOutputView[] => {
  if (!result) {
    return [];
  }

  const listView: IWorkflowOutputView[] = [];
  result.configs.forEach((config: IWorkflowOutputConfig) => {
    const listEntry = getEntries(result, config.name);
    if (listEntry.length === 0) {
      return;
    }

    let value = listEntry[listEntry.length - 1].value;
    if (config.mode === WorkflowOutputMode.ALL_TEXT) {
      value = listEntry.map((entry) => entry.value).join("\n");
    } else if (config.mode === WorkflowOutputMode.PER_PROFILE) {
      const listLine = listEntry
        .slice(0, MAX_LINES_IN_VIEW)
        .map((entry) => `${entry.profileId}: ${entry.value}`);
      if (listEntry.length > MAX_LINES_IN_VIEW) {
        listLine.push(`... +${listEntry.length - MAX_LINES_IN_VIEW} more`);
      }
      value = listLine.join("\n");
    }
    listView.push({ name: config.name, mode: config.mode, value });
  });
  return listView;
};

const EXPIRE_AFTER_MS = 24 * 60 * 60 * 1000; // unused last outputs are dropped after 24 hours
const SWEEP_INTERVAL_MS = 60 * 60 * 1000;

// what earlier jobs of one schedule run produced
type IScheduleState = {
  sharedValues: IProfileValues; // one value / all as text
  perProfileValues: { [variableName: string]: IProfileValues };
  lostVariableNames: Set<string>;
};

type ILastEntry = {
  workflowId: number;
  campaignId: number;
  outputs: IWorkflowOutputs;
  lastUsedAt: number;
};

// All workflow outputs, in memory only. It holds two things with different lifetimes:
// 1. schedule run (key: scheduleId): outputs the jobs of ONE schedule run pass to the next jobs.
//    startSchedule() creates it, endSchedule() frees it. A later job wins when two jobs output the
//    same variable. Manual runs have scheduleId 0 and never create one (no later jobs).
// 2. last run (key: workflow + campaign): outputs of the most recent run, manual or scheduled,
//    for "View output". Dropped when nobody produced or viewed them for 24 hours.
class WorkflowOutputStore {
  private mapSchedule: Map<number, IScheduleState> = new Map();
  private mapLast: Map<string, ILastEntry> = new Map();
  private sweepTimer: NodeJS.Timeout | null = null;

  startSchedule = (scheduleId: number) => {
    this.mapSchedule.set(scheduleId, {
      sharedValues: {},
      perProfileValues: {},
      lostVariableNames: new Set(),
    });
  };

  endSchedule = (scheduleId: number) => {
    this.mapSchedule.delete(scheduleId);
  };

  addJobOutputs = (
    scheduleId: number,
    outputs: IWorkflowOutputs | null | undefined,
  ) => {
    const state = this.mapSchedule.get(scheduleId);
    if (!state) {
      return;
    }

    outputs?.configs.forEach((config: IWorkflowOutputConfig) => {
      const listEntry = getEntries(outputs, config.name);
      if (listEntry.length === 0) {
        return;
      }

      state.lostVariableNames.delete(config.name);
      delete state.sharedValues[config.name];
      delete state.perProfileValues[config.name];
      if (config.mode === WorkflowOutputMode.PER_PROFILE) {
        state.perProfileValues[config.name] = Object.fromEntries(
          listEntry.map((entry) => [entry.profileId, entry.value]),
        );
      } else if (config.mode === WorkflowOutputMode.ALL_TEXT) {
        state.sharedValues[config.name] = listEntry
          .map((entry) => entry.value)
          .join("\n");
      } else {
        state.sharedValues[config.name] = listEntry[listEntry.length - 1].value;
      }
    });
  };

  // a job finished before an app restart: its outputs are gone, but we know their variable names
  addLostVariableNames = (scheduleId: number, variableNames: string[]) => {
    const state = this.mapSchedule.get(scheduleId);
    variableNames.forEach((variableName: string) =>
      state?.lostVariableNames.add(variableName),
    );
  };

  getLostVariableNames = (scheduleId: number): string[] => {
    return Array.from(
      this.mapSchedule.get(scheduleId)?.lostVariableNames || [],
    );
  };

  // variables for one profile: shared outputs + that profile's own per-profile values
  getVariables = (
    scheduleId: number,
    profileId?: number | string,
  ): IWorkflowVariable[] => {
    const state = this.mapSchedule.get(scheduleId);
    if (!state) {
      return [];
    }

    const listVariable: IWorkflowVariable[] = [];
    Object.entries(state.sharedValues).forEach(([variableName, value]) => {
      listVariable.push({
        variable: variableName,
        value,
        sourceType: WorkflowVariableSourceType.PREVIOUS_OUTPUT,
      });
    });
    Object.entries(state.perProfileValues).forEach(
      ([variableName, mapValue]) => {
        listVariable.push({
          variable: variableName,
          value: mapValue[String(profileId)] || "",
          sourceType: WorkflowVariableSourceType.PREVIOUS_OUTPUT,
        });
      },
    );
    return listVariable;
  };

  // "NAME: value" lines for agent jobs
  toText = (scheduleId: number): string => {
    const state = this.mapSchedule.get(scheduleId);
    if (!state) {
      return "";
    }

    const listLine: string[] = [];
    Object.entries(state.sharedValues).forEach(([variableName, value]) => {
      listLine.push(
        value.includes("\n")
          ? `${variableName}:\n${value}`
          : `${variableName}: ${value}`,
      );
    });
    Object.entries(state.perProfileValues).forEach(
      ([variableName, mapValue]) => {
        Object.entries(mapValue).forEach(([profileId, value]) => {
          listLine.push(`${variableName}[profile ${profileId}]: ${value}`);
        });
      },
    );
    // this text goes into an agent prompt (an LLM provider): hide private keys and seed phrases
    return redact(listLine.join("\n")).text;
  };

  private getLastKey = (workflowId: number, campaignId: number): string => {
    return `${workflowId}:${campaignId}`;
  };

  // a new run replaces the old entry
  setLast = (
    workflowId: number,
    campaignId: number,
    outputs: IWorkflowOutputs | null,
  ) => {
    const key = this.getLastKey(workflowId, campaignId);
    if (!outputs) {
      this.mapLast.delete(key);
      return;
    }
    this.mapLast.set(key, {
      workflowId,
      campaignId,
      outputs,
      lastUsedAt: Date.now(),
    });
    this.sweep();
    this.startSweepTimer();
  };

  // viewing counts as using, so outputs someone is looking at do not expire
  getLast = (
    workflowId: number,
    campaignId: number,
  ): IWorkflowOutputs | null => {
    const key = this.getLastKey(workflowId, campaignId);
    const entry = this.mapLast.get(key);
    if (!entry) {
      return null;
    }
    if (Date.now() - entry.lastUsedAt > EXPIRE_AFTER_MS) {
      this.mapLast.delete(key);
      return null;
    }
    entry.lastUsedAt = Date.now();
    return entry.outputs;
  };

  deleteByWorkflow = (listWorkflowId: number[]) => {
    this.deleteLastWhere((entry) => listWorkflowId.includes(entry.workflowId));
  };

  deleteByCampaign = (listCampaignId: number[]) => {
    this.deleteLastWhere((entry) => listCampaignId.includes(entry.campaignId));
  };

  sweep = () => {
    const now = Date.now();
    this.deleteLastWhere((entry) => now - entry.lastUsedAt > EXPIRE_AFTER_MS);
  };

  private deleteLastWhere = (shouldDelete: (entry: ILastEntry) => boolean) => {
    this.mapLast.forEach((entry: ILastEntry, key: string) => {
      if (shouldDelete(entry)) {
        this.mapLast.delete(key);
      }
    });
    if (this.mapLast.size === 0 && this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
  };

  // covers an app that sits idle after the last run; does not keep the process alive
  private startSweepTimer = () => {
    if (this.sweepTimer) {
      return;
    }
    this.sweepTimer = setInterval(this.sweep, SWEEP_INTERVAL_MS);
    this.sweepTimer.unref();
  };
}

const workflowOutputStore = new WorkflowOutputStore();

export {
  buildWorkflowOutputs,
  workflowOutputStore,
  getOutputConfigsFromWorkflowData,
  resolveProfileOutputs,
  getLostVariableNamesUsed,
  applyPreviousOutputs,
  toOutputViews,
};
