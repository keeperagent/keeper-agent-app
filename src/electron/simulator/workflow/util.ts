import _ from "lodash";
import {
  ColumnConfig,
  ICampaign,
  ICampaignProfile,
  INodeConfig,
  IResource,
  IWorkflow,
  IWorkflowVariable,
  WorkflowVariableSourceType,
} from "@/electron/type";
import {
  EXTENSION,
  NODE_TYPE,
  WORKFLOW_TYPE,
  WALLET_VARIABLE,
} from "@/electron/constant";
import { INode, IEdge, EdgeConditionType } from "./common";
import {
  getCampaignAdditionalColumn,
  getResourceColumn,
} from "@/service/tableView";
import { updateVariable } from "@/electron/simulator/util";

const updateItemInList = (indexOfData: number, listData: any[], data?: any) => {
  const tempListData = [...listData];

  if (indexOfData !== -1) {
    tempListData.splice(indexOfData, 1, data);
  }

  return tempListData;
};

const getStartNodeId = (nodes: INode[]): string => {
  const startNode = nodes?.find(
    (node: INode) => node.type === NODE_TYPE.START_NODE,
  );
  return startNode?.id || "";
};

const getNextNodeId = (
  currentNodeId: string,
  edges: IEdge[],
  hasError: boolean,
): string | null => {
  const outgoingEdges = edges?.filter(
    (edge: IEdge) => edge.source === currentNodeId,
  );

  if (!outgoingEdges?.length) {
    return null;
  }

  // if node has typed edges, use conditionType to pick the right one
  const hasTypedEdges = outgoingEdges.some((edge: IEdge) => edge.conditionType);
  if (hasTypedEdges) {
    const conditionType = hasError
      ? EdgeConditionType.ON_ERROR
      : EdgeConditionType.ON_SUCCESS;
    const matchedEdge = outgoingEdges.find(
      (edge: IEdge) => edge.conditionType === conditionType,
    );
    return matchedEdge?.target || null;
  }

  // single edge with no conditionType — always follow it
  return outgoingEdges[0]?.target || null;
};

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

export {
  getStartNodeId,
  getNextNodeId,
  updateItemInList,
  enhanceConfigWithExtensionID,
  getVariableFromProfile,
  buildHandoffVariables,
};
