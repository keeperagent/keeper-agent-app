import { nodeEndpointGroupDB } from "@/electron/database/nodeEndpointGroup";
import { rpcLimiter } from "./rpcLimiter";

// called when the app starts and after each change of the endpoints or their groups
export const loadRpcLimits = async (): Promise<void> => {
  const [listLimit, err] = await nodeEndpointGroupDB.getListRpcLimit();
  if (!err) {
    rpcLimiter.setLimits(listLimit);
  }
};
