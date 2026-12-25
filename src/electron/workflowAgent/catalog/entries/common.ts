import { WALLET_VARIABLE } from "@/electron/constant";
import { NODE_ACTION } from "@/electron/simulator/constant";
import { DEFAULT_SLEEP_TIME } from "@/config/constant";
import type { CatalogCommonDefaults, FieldSpec } from "../types";

// what most forms save: go on after success, pause after an error
export const DEFAULT_ACTIONS = {
  onSuccess: NODE_ACTION.CONTINUE_RUN,
  onError: NODE_ACTION.PAUSE_THREAD,
};

// the same, for forms that also save maxConcurrency (0 = no limit)
export const FIXED_ACTIONS = { ...DEFAULT_ACTIONS, maxConcurrency: 0 };

export const commonDefaults = (timeoutMs: number): CatalogCommonDefaults => ({
  sleep: DEFAULT_SLEEP_TIME,
  timeout: timeoutMs / 1000,
  retry: 0,
});

export const PRIVATE_KEY_VARIABLE = `{{${WALLET_VARIABLE.WALLET_PRIVATE_KEY}}}`;
export const WALLET_ADDRESS_VARIABLE = `{{${WALLET_VARIABLE.WALLET_ADDRESS}}}`;

export const nodeEndpointGroupField = (chain = "this chain"): FieldSpec => ({
  path: "nodeEndpointGroupId",
  type: "number",
  unit: "id of an RPC node group (list_node_endpoint_groups)",
  description: `RPC group for ${chain}. Never invent an id: pick one from list_node_endpoint_groups with the same chain, else leave it for the user.`,
  allowVariable: false,
});
