import _ from "lodash";
import {
  COMPARISION_EXPRESSION,
  ENCRYPT_MODE,
  IS_RESOURCE_EXIST,
  IS_WALLET_EXIST,
  NUMBER_OF_COLUMN,
  PROFILE_STATUS,
  WALLET_VARIABLE,
  WORKFLOW_TYPE,
} from "@/electron/constant";
import { DEFAULT_TIMEOUT } from "@/electron/simulator/constant";
import { DEFAULT_SLEEP_TIME } from "@/config/constant";
import type {
  ICheckResourceNodeConfig,
  IGenerateProfileNodeConfig,
  IOnOffProfileNodeConfig,
  ISaveResourceNodeConfig,
  ISaveWalletNodeConfig,
  ISelectWalletNodeConfig,
  IUpdateProfileNodeConfig,
} from "@/electron/type";
import { isValuePresent } from "../configPath";
import { checkRequiredFields, defineCatalogEntry } from "../defineEntry";
import {
  CatalogCategory,
  type CatalogCommonDefaults,
  type CatalogEntry,
  type FieldSpec,
} from "../types";
import { FIXED_ACTIONS, commonDefaults } from "./common";

// these forms hide the timeout
const NO_TIMEOUT_DEFAULTS: CatalogCommonDefaults = {
  sleep: DEFAULT_SLEEP_TIME,
  retry: 0,
};

const NOT_ENCRYPTED = { encryptKey: "", mode: ENCRYPT_MODE.NO_ENSCRYPT };

const groupField = (path: string, kind: string, note: string): FieldSpec => ({
  path,
  type: "number",
  unit: `id of a ${kind} group`,
  description: `The ${kind} group. Only an id the user gave; otherwise leave it for the user.${note}`,
  allowVariable: false,
});

const COLUMN_KEYS = Array.from(
  { length: NUMBER_OF_COLUMN },
  (_value, index) => `col${index + 1}`,
);

const selectWallet = defineCatalogEntry<ISelectWalletNodeConfig>({
  type: WORKFLOW_TYPE.SELECT_WALLET,
  title: "Find a wallet in a wallet group and use it",
  category: CatalogCategory.WALLET,
  when: "Look up a wallet by address in a wallet group; when found, the next steps use it as the profile's wallet.",
  notWhen:
    "Not needed for the profile's own wallet: {{WALLET_ADDRESS}} is there from the start. Not to save a new wallet (SAVE_WALLET).",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    groupField("walletGroupId", "wallet", ""),
    {
      path: "fieldName",
      type: "enum",
      enum: Object.values(WALLET_VARIABLE),
      default: WALLET_VARIABLE.WALLET_ADDRESS,
      description:
        "Which wallet field to search. Keep WALLET_ADDRESS; the others hold secrets.",
      allowVariable: false,
    },
    {
      path: "compareValue",
      type: "string",
      description: "Value to find, e.g. {{TARGET_ADDRESS}}.",
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...FIXED_ACTIONS, ...NOT_ENCRYPTED },
  commonDefaults: NO_TIMEOUT_DEFAULTS,
  version: "v1.1",
  extraOutputs: [
    {
      name: IS_WALLET_EXIST,
      description:
        "TRUE or FALSE; when TRUE the WALLET_* variables now hold the found wallet",
    },
  ],
  required: ["walletGroupId", "fieldName", "compareValue"],
  examples: [
    {
      description: "Use the wallet with a given address",
      fields: {
        walletGroupId: 1,
        fieldName: "WALLET_ADDRESS",
        compareValue: "{{TARGET_ADDRESS}}",
      },
    },
  ],
});

const checkResource = defineCatalogEntry<ICheckResourceNodeConfig>({
  type: WORKFLOW_TYPE.CHECK_RESOURCE,
  title: "Find a row in a resource group",
  category: CatalogCategory.DATA,
  when: "Look up a resource by the value of one column; when found, its columns become variables for the next steps.",
  notWhen:
    "Not needed for the resources linked to the profile: their columns are variables from the start.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    groupField(
      "resourceGroupId",
      "resource",
      " To read its column variables afterwards, declare their names in the workflow variables.",
    ),
    {
      path: "fieldName",
      type: "enum",
      enum: COLUMN_KEYS,
      description:
        "Column to search, by position: col1 is the group's first column.",
      allowVariable: false,
    },
    {
      path: "compareValue",
      type: "string",
      description: "Value to find; may contain variables.",
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...FIXED_ACTIONS, ...NOT_ENCRYPTED },
  commonDefaults: NO_TIMEOUT_DEFAULTS,
  version: "v1.1",
  extraOutputs: [{ name: IS_RESOURCE_EXIST, description: "TRUE or FALSE" }],
  required: ["resourceGroupId", "fieldName", "compareValue"],
  examples: [
    {
      description: "Is this email already saved?",
      fields: {
        resourceGroupId: 1,
        fieldName: "col1",
        compareValue: "{{EMAIL}}",
      },
    },
  ],
});

const walletSecretField = (path: string, what: string): FieldSpec => ({
  path,
  type: "string",
  sensitive: true,
  description: `${what}, only as a variable an earlier node set (e.g. {{VANITY_PRIVATE_KEY}}). Never write the value itself.`,
  allowVariable: true,
});

const saveWallet = defineCatalogEntry<ISaveWalletNodeConfig>({
  type: WORKFLOW_TYPE.SAVE_WALLET,
  title: "Save a new wallet to a wallet group",
  category: CatalogCategory.WALLET,
  when: "Keep a wallet created during the run, e.g. the one from GENERATE_VANITY_ADDRESS.",
  notWhen:
    "Not for the profile's own wallet: it is already saved. Saved without encryption unless the user sets a key in the node.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    groupField("walletGroup", "wallet", ""),
    {
      path: "address",
      type: "address",
      description: "Address of the wallet, usually a variable.",
      allowVariable: true,
    },
    walletSecretField("privateKey", "Private key"),
    walletSecretField("phrase", "Seed phrase"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS, ...NOT_ENCRYPTED },
  commonDefaults: NO_TIMEOUT_DEFAULTS,
  version: "v1.1",
  required: ["walletGroup", "address"],
  examples: [
    {
      description: "Save a generated wallet",
      fields: {
        walletGroup: 1,
        address: "{{VANITY_ADDRESS}}",
        privateKey: "{{VANITY_PRIVATE_KEY}}",
      },
    },
  ],
});

const saveResource = defineCatalogEntry<ISaveResourceNodeConfig>({
  type: WORKFLOW_TYPE.SAVE_RESOURCE,
  title: "Save a row to a resource group",
  category: CatalogCategory.DATA,
  when: "Store results as a new row of a resource group: one value per column, or many rows at once from JSON.",
  notWhen:
    "Not to change a campaign column of the profile (use UPDATE_PROFILE). It adds a new row on every run.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    groupField("resourceGroup", "resource", ""),
    {
      path: "isInsertMultipleResource",
      type: "boolean",
      default: false,
      description: "true: save many rows from batchValue instead of col1...",
      allowVariable: false,
    },
    {
      path: "batchValue",
      type: "string",
      description:
        'Many rows as a JSON array whose keys are the group\'s column variables, e.g. [{"EMAIL":"a@b.c"}], usually a variable.',
      allowVariable: true,
    },
    ...COLUMN_KEYS.map(
      (columnKey, index): FieldSpec => ({
        path: columnKey,
        type: "string",
        description: `Value of column ${index + 1}.`,
        allowVariable: true,
      }),
    ),
  ],
  fixedDefaults: { ...FIXED_ACTIONS, ...NOT_ENCRYPTED },
  commonDefaults: NO_TIMEOUT_DEFAULTS,
  version: "v1.1",
  required: ["resourceGroup"],
  isConfigComplete: (config) => {
    if (_.get(config, "isInsertMultipleResource") === true) {
      return checkRequiredFields(config, ["resourceGroup", "batchValue"]);
    }
    const hasColumn = COLUMN_KEYS.some((columnKey) =>
      isValuePresent(_.get(config, columnKey)),
    );
    return checkRequiredFields(
      config,
      hasColumn ? ["resourceGroup"] : ["resourceGroup", "col1"],
    );
  },
  examples: [
    {
      description: "Save the wallet and its transaction",
      fields: {
        resourceGroup: 1,
        col1: "{{WALLET_ADDRESS}}",
        col2: "{{TX_HASH}}",
      },
    },
  ],
});

const updateProfile = defineCatalogEntry<IUpdateProfileNodeConfig>({
  type: WORKFLOW_TYPE.UPDATE_PROFILE,
  title: "Save a value to a campaign column of the profile",
  category: CatalogCategory.DATA,
  when: "Remember something per profile between runs (points, status, last tx hash) in one of the campaign's columns.",
  notWhen:
    "Not for a value used only in this run (use SET_ATTRIBUTE). The campaign must already have the column.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "columnVariableName",
      type: "variableRef",
      description:
        "Variable name of the campaign column, from list_available_variables (source campaign-column). Later nodes read the new value from it.",
      allowVariable: false,
    },
    {
      path: "columnValue",
      type: "string",
      description: "New value; may contain variables.",
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: NO_TIMEOUT_DEFAULTS,
  version: "v1.1",
  outputVariable: {
    field: "columnVariableName",
    type: "string",
    description: "The value just saved",
  },
  required: ["columnVariableName", "columnValue"],
  // the form saves the column's position; code finds it from its variable
  adapter: async (fields, context) => {
    const columnByVariable = context.campaignColumns || {};
    const columnVariable =
      columnByVariable[String(fields.columnVariableName || "")] || "";
    return {
      config: { columnVariable } as Partial<IUpdateProfileNodeConfig>,
      needsInput: columnVariable ? [] : ["columnVariable"],
    };
  },
  isConfigComplete: (config) =>
    checkRequiredFields(config, [
      "columnVariable",
      "columnVariableName",
      "columnValue",
    ]),
  examples: [
    {
      description: "Remember the last transaction",
      fields: { columnVariableName: "LAST_TX", columnValue: "{{TX_HASH}}" },
    },
  ],
});

const onOffProfile = defineCatalogEntry<IOnOffProfileNodeConfig>({
  type: WORKFLOW_TYPE.ON_OFF_PROFILE,
  title: "Turn the profile on or off for later runs",
  category: CatalogCategory.DATA,
  when: "Set the profile ACTIVE or INACTIVE in its campaign when a condition is true, e.g. off when it has no funds left.",
  notWhen:
    "Not to branch (use CHECK_CONDITION): the flow always goes on, and this run is not stopped.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "leftSide",
      type: "string",
      description: "Left side, usually a variable, e.g. {{BALANCE}}.",
      allowVariable: true,
    },
    {
      path: "condition",
      type: "enum",
      enum: Object.values(COMPARISION_EXPRESSION),
      description: "How to compare the left side with the right side.",
      allowVariable: false,
    },
    {
      path: "rightSide",
      type: "string",
      description: "Right side: a value or a variable.",
      allowVariable: true,
    },
    {
      path: "profileStatus",
      type: "enum",
      enum: Object.values(PROFILE_STATUS),
      default: PROFILE_STATUS.ACTIVE,
      description:
        "Status set when the condition is true; nothing changes when it is false.",
      allowVariable: false,
    },
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  required: ["leftSide", "condition", "rightSide"],
  examples: [
    {
      description: "Turn off profiles with less than 0.01",
      fields: {
        leftSide: "{{BALANCE}}",
        condition: "SMALLER",
        rightSide: "0.01",
        profileStatus: "INACTIVE",
      },
    },
  ],
});

const generateProfile = defineCatalogEntry<IGenerateProfileNodeConfig>({
  type: WORKFLOW_TYPE.GENERATE_PROFILE,
  title: "Create temporary profiles for a run without a campaign",
  category: CatalogCategory.DATA,
  when: "Only as the FIRST node of a workflow run without a campaign: one temporary profile per list of variables.",
  notWhen:
    "Not when the workflow runs in a campaign (its profiles are used), and never after another node.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "listProfile",
      type: "list",
      itemKeys: ["variable", "value"],
      isNestedList: true,
      description:
        "One list per profile, each item {variable, value}. Give every profile the same variables. Never put secrets here.",
      allowVariable: false,
    },
  ],
  fixedDefaults: { maxConcurrency: 0 },
  commonDefaults: { sleep: DEFAULT_SLEEP_TIME },
  version: "v1.1",
  extraOutputs: [
    {
      field: "listProfile",
      description: "Each profile gets the variables of its own list",
    },
  ],
  required: ["listProfile"],
  examples: [
    {
      description: "Two profiles with a different token",
      fields: {
        listProfile: [
          [{ variable: "TOKEN", value: "ETH" }],
          [{ variable: "TOKEN", value: "SOL" }],
        ],
      },
    },
  ],
});

export const RECORDS_ENTRIES: CatalogEntry[] = [
  selectWallet,
  checkResource,
  saveWallet,
  saveResource,
  updateProfile,
  onOffProfile,
  generateProfile,
];
