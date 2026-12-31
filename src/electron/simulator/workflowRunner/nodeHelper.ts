import { IFlowProfile } from "@/electron/type";
import { nodeEndpointDB } from "@/electron/database/nodeEndpoint";
import { updateVariable } from "@/electron/simulator/util";

// "Timeout" of the node in milliseconds, or @defaultTimeout when it is empty
export const getTimeout = (
  config: object | null | undefined,
  defaultTimeout = 0,
): number => {
  const { timeout } = (config || {}) as { timeout?: number };
  return (timeout || 0) * 1000 || defaultTimeout;
};

// the URLs of the node provider the user picked in the node
export const getNodeEndpoints = async (groupId?: number): Promise<string[]> => {
  if (!groupId) {
    throw Error("Node Provider is missing");
  }
  const [listNodeEndpoint, err] =
    await nodeEndpointDB.getListEndpointUrl(groupId);
  if (err) {
    throw err;
  }
  return listNodeEndpoint;
};

// Returns a new profile that has these variables. Example: saveVariables(flowProfile, { balance: "10" })
export const saveVariables = (
  flowProfile: IFlowProfile,
  mapValue: { [variable: string]: any },
): IFlowProfile => {
  let listVariable = flowProfile.listVariable || [];
  Object.entries(mapValue).forEach(([variable, value]) => {
    listVariable = updateVariable(listVariable, { variable, value });
  });
  return { ...flowProfile, listVariable };
};

export const saveVariable = (
  flowProfile: IFlowProfile,
  variable: string | undefined,
  value: any,
): IFlowProfile => {
  return saveVariables(flowProfile, { [variable || ""]: value });
};
