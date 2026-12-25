// Processor catalog: one machine-readable entry per WORKFLOW_TYPE.
import type { INodeConfig } from "@/electron/type";
import type { NODE_TYPE, WORKFLOW_TYPE } from "@/electron/constant";

export enum CatalogCategory {
  BROWSER = "BROWSER",
  ONCHAIN = "ONCHAIN",
  WALLET = "WALLET",
  SOCIAL = "SOCIAL",
  LOGIC = "LOGIC",
  DATA = "DATA",
  AGENT = "AGENT",
}

export enum CatalogChain {
  EVM = "EVM",
  SOLANA = "SOLANA",
  SUI = "SUI",
  APTOS = "APTOS",
}

// the wallet extensions the workflow agent can use
export enum WalletName {
  METAMASK = "METAMASK",
  RABBY = "RABBY",
  PHANTOM = "PHANTOM",
  MARTIAN = "MARTIAN",
}

export type FieldType =
  | "string"
  | "number"
  | "boolean"
  | "enum"
  | "variableRef" // a variable name the node writes or reads, e.g. "balance"
  | "selector"
  | "address"
  | "duration"
  | "list";

export type FieldSpec = {
  // config path; flat names preferred, one level of nesting allowed: "swapInput.amount"
  path: string;
  type: FieldType;
  enum?: string[];
  // required for "number" and "duration" fields: "seconds", "percent (1 = 1%)", ...
  unit?: string;
  default?: unknown;
  // hand-written: what it does, valid range, gotchas
  description: string;
  // never shown to the model from references, the agent may only put one {{variable}} here (graph/fieldCheck.ts)
  sensitive?: boolean;
  // "list" of objects with these keys (default: a list of strings)
  itemKeys?: string[];
  // "list" whose items are themselves lists of such objects
  isNestedList?: boolean;
  // may contain {{variable}}
  allowVariable: boolean;
};

export type CatalogCommonDefaults = {
  sleep: number;
  timeout?: number;
  retry?: number;
};

export type CatalogOutputVariable = {
  field: string; // config field that holds the variable name, usually "variable"
  type: string; // what the variable contains at run time: "number", "boolean", ...
  description: string;
};

// Other variables a node sets: the name is in a config field, or fixed by the
// runner. A list of {variable, value} objects sets each item's variable.
export type CatalogExtraOutput = {
  field?: string;
  name?: string;
  description: string;
};

export type ConfigCompleteness = {
  ok: boolean;
  missing: string[];
};

export type AgentFieldValues = Record<string, unknown>;

// Result of an adapter: real config values, plus fields it could not resolve
export type CatalogAdapterResult = {
  config: Partial<INodeConfig>;
  needsInput: string[];
  keepExisting?: string[];
};

// What code already knows, for fields the agent does not fill in
export type CatalogAdapterContext = {
  telegramSettings?: { botToken: string; chatId: string };
  // variable name → profile column, for Update profile
  campaignColumns?: Record<string, string>;
  // the same password for every wallet node built in one turn
  generatedWalletPassword?: string;
  // RPC group id → EVM chain id, to find a token's address on that chain
  evmChainIdByGroup?: Record<number, number>;
};

export type CatalogExample = {
  description: string;
  fields: AgentFieldValues;
};

export type CatalogEntry = {
  type: WORKFLOW_TYPE;
  // editor node type the compiled node gets
  nodeType: NODE_TYPE.CUSTOM_NODE | NODE_TYPE.COMMENT_NODE;
  title: string;
  category: CatalogCategory;
  when: string; // one sentence: when to use it
  notWhen: string; // the trap this type is confused with
  chain?: CatalogChain;
  needsBrowser: boolean;
  needsWalletExtension?: WalletName;
  movesFunds: boolean; // drives the 🔒 badge and extra validator checks
  agentFields: FieldSpec[]; // the ONLY fields the model may set
  // everything else, filled by code: what the node's form saves when the user
  // changes nothing (onSuccess, onError, maxConcurrency, fixed modes, ...)
  fixedDefaults: Record<string, unknown>;
  commonDefaults: CatalogCommonDefaults;
  version: string; // node data version written by the palette, e.g. "v1.1"
  outputVariable?: CatalogOutputVariable;
  extraOutputs?: CatalogExtraOutput[];
  required: string[]; // agentFields paths needed for status RUN
  // turns the agent's values into what the node saves: "ETH" → its address
  adapter?: (
    fields: AgentFieldValues,
    context: CatalogAdapterContext,
    // the node as it was before an edit; missing for a new node
    savedConfig?: Record<string, unknown>,
  ) => Promise<CatalogAdapterResult>;
  isConfigComplete: (config: Record<string, unknown>) => ConfigCompleteness;
  examples: CatalogExample[];
};
