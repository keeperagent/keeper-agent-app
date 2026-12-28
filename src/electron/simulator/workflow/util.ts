import _ from "lodash";
import {
  ColumnConfig,
  ICampaign,
  ICampaignProfile,
  INodeConfig,
  IResource,
  IWorkflow,
  IFlowProfile,
  IWorkflowVariable,
  WorkflowVariableSourceType,
} from "@/electron/type";
import {
  EXTENSION,
  LIST_WALLET_SECRET,
  WORKFLOW_TYPE,
  WALLET_VARIABLE,
} from "@/electron/constant";
import {
  getCampaignAdditionalColumn,
  getResourceColumn,
} from "@/service/tableView";
import { updateVariable } from "@/electron/simulator/util";

const WALLET_EXTENSION_BY_WORKFLOW_TYPE: { [workflowType: string]: string } = {
  [WORKFLOW_TYPE.IMPORT_METAMASK_WALLET]: EXTENSION.METAMASK,
  [WORKFLOW_TYPE.UNLOCK_METAMASK_WALLET]: EXTENSION.METAMASK,
  [WORKFLOW_TYPE.CONNECT_METAMASK_WALLET]: EXTENSION.METAMASK,
  [WORKFLOW_TYPE.APPROVE_METAMASK_WALLET]: EXTENSION.METAMASK,
  [WORKFLOW_TYPE.CANCEL_METAMASK_WALLET]: EXTENSION.METAMASK,
  [WORKFLOW_TYPE.CONFIRM_METAMASK_WALLET]: EXTENSION.METAMASK,
  [WORKFLOW_TYPE.IMPORT_RABBY_WALLET]: EXTENSION.RABBY_WALLET,
  [WORKFLOW_TYPE.UNLOCK_RABBY_WALLET]: EXTENSION.RABBY_WALLET,
  [WORKFLOW_TYPE.ADD_NETWORK_RABBY_WALLET]: EXTENSION.RABBY_WALLET,
  [WORKFLOW_TYPE.CONNECT_RABBY_WALLET]: EXTENSION.RABBY_WALLET,
  [WORKFLOW_TYPE.CANCEL_RABBY_WALLET]: EXTENSION.RABBY_WALLET,
  [WORKFLOW_TYPE.SIGN_RABBY_WALLET]: EXTENSION.RABBY_WALLET,
  [WORKFLOW_TYPE.IMPORT_MARTIAN_WALLET]: EXTENSION.MARTIAN_WALLET,
  [WORKFLOW_TYPE.UNLOCK_MARTIAN_WALLET]: EXTENSION.MARTIAN_WALLET,
  [WORKFLOW_TYPE.APPROVE_MARTIAN_WALLET]: EXTENSION.MARTIAN_WALLET,
  [WORKFLOW_TYPE.SWITCH_MARTIAN_WALLET]: EXTENSION.MARTIAN_WALLET,
  [WORKFLOW_TYPE.IMPORT_PHANTOM_WALLET]: EXTENSION.PHANTOM_WALLET,
  [WORKFLOW_TYPE.UNLOCK_PHANTOM_WALLET]: EXTENSION.PHANTOM_WALLET,
  [WORKFLOW_TYPE.CONNECT_PHANTOM_WALLET]: EXTENSION.PHANTOM_WALLET,
  [WORKFLOW_TYPE.CLICK_CONFIRM_PHANTOM_WALLET]: EXTENSION.PHANTOM_WALLET,
};

const getWalletExtensionKey = (workflowType: string): string | null => {
  return WALLET_EXTENSION_BY_WORKFLOW_TYPE[workflowType] || null;
};

const enhanceConfigWithExtensionID = (
  nodeConfig: INodeConfig,
  mapExtensionID: {
    [extensionKey: string]: string;
  },
) => {
  const workflowType = (nodeConfig?.workflowType as WORKFLOW_TYPE) || "";
  const extensionKey = getWalletExtensionKey(workflowType);
  const extensionID = extensionKey ? mapExtensionID[extensionKey] : undefined;

  if (extensionID) {
    (nodeConfig as any).extensionID = extensionID;
  }

  return nodeConfig;
};

const getVariableFromProfile = (
  profile: ICampaignProfile | null,
  campaign: ICampaign | null,
  workflow: IWorkflow | null,
  globalVariables: IWorkflowVariable[] = [],
): IWorkflowVariable[] => {
  const mapVariable: { [key: string]: IWorkflowVariable } = {};

  // global variables — lowest priority
  globalVariables.forEach((variable: IWorkflowVariable) => {
    if (variable?.variable) {
      mapVariable[variable.variable] = {
        ...variable,
        sourceType: WorkflowVariableSourceType.GLOBAL,
      };
    }
  });

  // workflow config variables — middle priority
  workflow?.listVariable?.forEach((variable: IWorkflowVariable) => {
    if (variable?.variable) {
      mapVariable[variable.variable] = {
        value: variable?.value,
        label: variable?.label,
        variable: variable?.variable,
        sourceType: WorkflowVariableSourceType.WORKFLOW,
      };
    }
  });

  if (profile === null) {
    return _.sortBy(
      Object.values(mapVariable),
      (variable: IWorkflowVariable) => variable?.variable,
    );
  }

  // only campaign has default wallet variables
  if (campaign) {
    const listWalletVariable: IWorkflowVariable[] = [
      {
        value: profile?.wallet?.address,
        variable: WALLET_VARIABLE.WALLET_ADDRESS,
        sourceType: WorkflowVariableSourceType.OTHER_WORKFLOW,
      },
      {
        value: profile?.wallet?.phrase,
        variable: WALLET_VARIABLE.WALLET_PHRASE,
        sourceType: WorkflowVariableSourceType.OTHER_WORKFLOW,
      },
      {
        value: profile?.wallet?.privateKey,
        variable: WALLET_VARIABLE.WALLET_PRIVATE_KEY,
        sourceType: WorkflowVariableSourceType.OTHER_WORKFLOW,
      },
    ];
    listWalletVariable.forEach((variable: IWorkflowVariable) => {
      if (variable?.variable) {
        mapVariable[variable.variable] = variable;
      }
    });
  }

  // variable from Resource
  profile?.listResource?.forEach((resource: IResource) => {
    const resourceColumn = getResourceColumn(resource?.group!);
    resourceColumn?.forEach((column: ColumnConfig) => {
      if (column?.variable) {
        mapVariable[column.variable] = {
          value: (resource as any)?.[column?.dataIndex!],
          label: column?.title!,
          variable: column?.variable,
          isSecret: column?.isSecret,
          sourceType: WorkflowVariableSourceType.OTHER_WORKFLOW,
        };
      }
    });
  });

  // variable from Campaign — highest priority
  const additionalColumn = getCampaignAdditionalColumn(campaign);
  additionalColumn?.forEach((column: ColumnConfig) => {
    if (column?.variable) {
      mapVariable[column.variable] = {
        value: (profile as any)?.[column?.dataIndex!],
        label: column?.title!,
        variable: column?.variable,
        sourceType: WorkflowVariableSourceType.OTHER_WORKFLOW,
      };
    }
  });

  const listVariable = Object.values(mapVariable);
  return _.sortBy(
    listVariable,
    (variable: IWorkflowVariable) => variable?.variable,
  );
};

const buildHandoffVariables = (
  carriedListVariable: IWorkflowVariable[] | undefined,
  nextWorkflow: IWorkflow | null,
  globalVariables: IWorkflowVariable[] = [],
): IWorkflowVariable[] => {
  let listVariable = getVariableFromProfile(
    null,
    null,
    nextWorkflow,
    globalVariables,
  );

  (carriedListVariable || [])
    .filter(
      (variable) =>
        variable?.sourceType === WorkflowVariableSourceType.OTHER_WORKFLOW,
    )
    .forEach((variable) => {
      listVariable = updateVariable(listVariable, variable);
    });

  return _.sortBy(
    listVariable,
    (variable: IWorkflowVariable) => variable?.variable,
  );
};

// Takes the wallet keys out of a profile before it becomes part of the run state, which the UI
// and the log can see. Only the key fields of a node can read them, see getSecretValue()
const takeSecrets = (
  flowProfile: IFlowProfile,
  carriedSecrets?: Map<string, string>, // from the previous step of the pipeline
): [IFlowProfile, Map<string, string>] => {
  const { profile, listVariable = [] } = flowProfile;
  const mapSecret = new Map<string, string>();
  listVariable.forEach(({ variable, value }) => {
    if (LIST_WALLET_SECRET.includes(variable)) {
      mapSecret.set(variable, value || "");
    }
  });
  carriedSecrets?.forEach((value, name) => mapSecret.set(name, value));

  const cleanFlowProfile: IFlowProfile = {
    ...flowProfile,
    listVariable: listVariable.filter(
      ({ variable }) => !mapSecret.has(variable),
    ),
  };
  if (profile?.wallet) {
    cleanFlowProfile.profile = {
      ...profile,
      wallet: _.omit(profile.wallet, ["phrase", "privateKey"]),
    };
  }
  return [cleanFlowProfile, mapSecret];
};

export {
  takeSecrets,
  enhanceConfigWithExtensionID,
  getVariableFromProfile,
  buildHandoffVariables,
};
