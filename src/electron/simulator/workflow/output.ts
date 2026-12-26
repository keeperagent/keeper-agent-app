import _ from "lodash";
import { redactSecrets } from "@/electron/service/secretGuard";
import {
  IFlowProfile,
  IWorkflowOutputConfig,
  IWorkflowOutputs,
  IWorkflowOutputView,
  IWorkflowVariable,
  WorkflowOutputMode,
  WorkflowVariableSourceType,
} from "@/electron/type";
import { NODE_TYPE } from "@/electron/constant";
import { INode } from "./common";

const MAX_LINES_IN_VIEW = 500;

type IProfileValues = { [variableName: string]: string };
type IProfileEntry = { profileId: string; value: string };

export const getActualValue = (
  value: string,
  listVariable: IWorkflowVariable[],
): string => {
  let actualValue = value;
  listVariable?.forEach((variable) => {
    const variableFormat = `{{${variable?.variable}}}`;
    actualValue = actualValue.replaceAll(variableFormat, variable?.value || "");
  });

  return actualValue;
};

const getOutputConfigs = (nodes: INode[]): IWorkflowOutputConfig[] => {
  const endNode = nodes.find((node) => node?.type === NODE_TYPE.END_NODE);
  return (endNode?.data?.config as any)?.outputs || [];
};

// outputs configured on the End node of a saved workflow (workflow.data is the graph JSON)
const getOutputConfigsFromWorkflowData = (
  workflowData?: string,
): IWorkflowOutputConfig[] => {
  if (!workflowData) {
    return [];
  }
  try {
    return getOutputConfigs(JSON.parse(workflowData)?.nodes || []);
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

/**
 * Collects the End node outputs of one run.
 *   add()      a profile finished: reads the outputs from its variables
 *   finish()   the run ended: returns the outputs of all profiles
 */
class OutputCollector {
  private listOutputConfig: IWorkflowOutputConfig[];
  private mapProfileValue: Map<string, IProfileValues> = new Map(); // by profileId

  constructor(nodes: INode[]) {
    this.listOutputConfig = getOutputConfigs(nodes);
  }

  add = (flowProfile: IFlowProfile, mapSecret: Map<string, string>) => {
    if (this.listOutputConfig.length === 0) {
      return;
    }
    // an output is shown in the UI, so a secret counts as empty
    const listEmptySecret: IWorkflowVariable[] = [...mapSecret.keys()].map(
      (variable) => ({ variable, value: "" }),
    );
    const mapValue = resolveProfileOutputs(this.listOutputConfig, [
      ...(flowProfile.listVariable || []),
      ...listEmptySecret,
    ]);
    if (!_.isEmpty(mapValue)) {
      // a profile that runs again overwrites its earlier result: last successful run wins
      this.mapProfileValue.set(
        String(flowProfile.profile?.id || flowProfile.threadID),
        mapValue,
      );
    }
  };

  finish = (): IWorkflowOutputs | null => {
    const outputs = buildWorkflowOutputs(
      this.listOutputConfig,
      this.mapProfileValue,
    );
    this.mapProfileValue.clear(); // the outputs are a copy, and the editor keeps the ended run
    return outputs;
  };
}

/**
 * Put earlier outputs into a profile's variables. They override global + workflow config, but
 * never data that belongs to the profile itself (wallet, resources, campaign columns, values
 * carried from the previous workflow).
 */
const applyPreviousOutputs = (
  listVariable: IWorkflowVariable[],
  outputScopeId: number,
  profileId?: number | string,
): IWorkflowVariable[] => {
  const listOutputVariable = workflowOutputStore.getVariables(
    outputScopeId,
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

// what earlier jobs of one run produced
type IRunScopeState = {
  sharedValues: IProfileValues; // one value / all as text
  perProfileValues: { [variableName: string]: IProfileValues };
};

type ILastEntry = {
  workflowId: number;
  campaignId: number;
  outputs: IWorkflowOutputs;
  lastUsedAt: number;
};

class WorkflowOutputStore {
  private mapScope: Map<number, IRunScopeState> = new Map();
  private mapLast: Map<string, ILastEntry> = new Map();
  private sweepTimer: NodeJS.Timeout | null = null;

  startScope = (outputScopeId: number) => {
    this.mapScope.set(outputScopeId, {
      sharedValues: {},
      perProfileValues: {},
    });
  };

  endScope = (outputScopeId: number) => {
    this.mapScope.delete(outputScopeId);
  };

  addJobOutputs = (
    outputScopeId: number,
    outputs: IWorkflowOutputs | null | undefined,
  ) => {
    const state = this.mapScope.get(outputScopeId);
    if (!state) {
      return;
    }

    outputs?.configs.forEach((config: IWorkflowOutputConfig) => {
      const listEntry = getEntries(outputs, config.name);
      if (listEntry.length === 0) {
        return;
      }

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

  // variables for one profile: shared outputs + that profile's own per-profile values
  getVariables = (
    outputScopeId: number,
    profileId?: number | string,
  ): IWorkflowVariable[] => {
    const state = this.mapScope.get(outputScopeId);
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
  toText = (outputScopeId: number): string => {
    const state = this.mapScope.get(outputScopeId);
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
    return redactSecrets(listLine.join("\n")).text;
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
  OutputCollector,
  workflowOutputStore,
  getOutputConfigsFromWorkflowData,
  applyPreviousOutputs,
  toOutputViews,
};
