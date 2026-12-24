// list_available_variables: the variables that
// exist when a run starts, mirroring getVariableFromProfile
// (simulator/workflow/util.ts). Outputs of earlier nodes are not listed here:
// the validator (VARIABLES) adds them along each path.
// PURE MODULE. Values are never returned: global and workflow variables can
// hold secrets, and the model only needs names.
import type {
  ICampaign,
  IResourceGroup,
  IWorkflow,
  IWorkflowVariable,
} from "@/electron/type";
import { WALLET_VARIABLE } from "@/electron/constant";
import {
  getCampaignAdditionalColumn,
  getResourceColumn,
} from "@/service/tableView";

export type AvailableVariableSource =
  | "global"
  | "workflow"
  | "wallet"
  | "campaign-column"
  | "resource-column";

export type AvailableVariable = {
  name: string;
  source: AvailableVariableSource;
  description?: string;
  // a secret: only for the wallet fields that ask for it, never in messages
  sensitive?: boolean;
  // campaign columns only: the profile field that stores it, e.g. "col1Value"
  column?: string;
};

export type AvailableVariablesResult = {
  variables: AvailableVariable[];
  // true when no campaign was given: wallet variables exist only inside a
  // campaign, so they are assumed (the UI warns about it)
  assumedCampaign: boolean;
};

export type AvailableVariablesInput = {
  globalVariables?: IWorkflowVariable[];
  workflow?: IWorkflow | null;
  campaign?: ICampaign | null;
};

const WALLET_VARIABLES: AvailableVariable[] = [
  {
    name: WALLET_VARIABLE.WALLET_ADDRESS,
    source: "wallet",
    description: "The profile's wallet address",
  },
  {
    name: WALLET_VARIABLE.WALLET_PHRASE,
    source: "wallet",
    description: "The profile's seed phrase",
    sensitive: true,
  },
  {
    name: WALLET_VARIABLE.WALLET_PRIVATE_KEY,
    source: "wallet",
    description: "The profile's private key",
    sensitive: true,
  },
];

export const collectAvailableVariables = (
  input: AvailableVariablesInput,
): AvailableVariablesResult => {
  // same priority as the runner: a later source replaces an earlier one
  const variableByName = new Map<string, AvailableVariable>();
  const addVariable = (variable: AvailableVariable) => {
    if (variable.name) {
      variableByName.set(variable.name, variable);
    }
  };

  (input.globalVariables || []).forEach((globalVariable) => {
    addVariable({
      name: globalVariable?.variable,
      source: "global",
      description: globalVariable?.label || undefined,
    });
  });
  (input.workflow?.listVariable || []).forEach((workflowVariable) => {
    addVariable({
      name: workflowVariable?.variable,
      source: "workflow",
      description: workflowVariable?.label || undefined,
    });
  });

  const campaign = input.campaign || null;
  WALLET_VARIABLES.forEach(addVariable);
  (campaign?.profileGroup?.listResourceGroup || []).forEach(
    (resourceGroup: IResourceGroup) => {
      getResourceColumn(resourceGroup).forEach((column) => {
        addVariable({
          name: column.variable || "",
          source: "resource-column",
          description: column.title || undefined,
        });
      });
    },
  );
  getCampaignAdditionalColumn(campaign).forEach((column) => {
    addVariable({
      name: column.variable || "",
      source: "campaign-column",
      description: column.title || undefined,
      column: column.dataIndex || undefined,
    });
  });

  const variables = [...variableByName.values()].sort((first, second) =>
    first.name.localeCompare(second.name),
  );
  return { variables, assumedCampaign: !campaign };
};
