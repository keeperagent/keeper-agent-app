import {
  IHandoffSession,
  INodeConfig,
  IWorkflowVariable,
} from "@/electron/type";

export type INode = {
  id: string;
  type: string;
  data: { config: INodeConfig };
};

export enum EdgeConditionType {
  ON_SUCCESS = "ON_SUCCESS",
  ON_ERROR = "ON_ERROR",
}

export type IEdge = {
  id: string;
  type: string;
  source: string;
  target: string;
  conditionType?: EdgeConditionType;
};

export type IWorkflowData = {
  nodes: INode[];
  edges: IEdge[];
};

export type IWorkflowState = {
  numberOfThread?: number;
  numberOfRound?: number;
  mapExtensionID?: { [extensionKey: string]: string };
  nodes?: INode[];
  edges?: IEdge[];
};

export type IRunInput = {
  workflowId: number;
  campaignId: number; // 0 without a campaign
  encryptKey?: string;
  overrideListVariable?: IWorkflowVariable[];
  isManual?: boolean; // started by the user: goes to the front of the queue
  shouldResetRound?: boolean; // start every profile of the campaign from round 0
  session?: IHandoffSession; // profiles + browsers of the previous pipeline step
  handoffToNext?: boolean;
  pipelineExecutionId?: number; // its entry in the run history
  pipelineId?: number;
  pipelineStepId?: number;
  scheduleId?: number;
};
