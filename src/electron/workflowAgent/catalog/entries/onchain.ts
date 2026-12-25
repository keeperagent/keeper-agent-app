import _ from "lodash";
import {
  CHAIN_TYPE,
  CUSTOM_CHAIN_ID,
  EVM_TRANSACTION_TYPE,
  PRICE_DATA_SOURCE,
  TOKEN_TYPE,
  WORKFLOW_TYPE,
} from "@/electron/constant";
import {
  DEFAULT_TIMEOUT,
  DEFAULT_EXTENSION_TIMEOUT,
} from "@/electron/simulator/constant";
import type {
  IEVMReadFromContractNodeConfig,
  IEVMWriteContractNodeConfig,
  IGetGasPriceNodeConfig,
  IGetTokenPriceNodeConfig,
  IGetWalletBalanceNodeConfig,
  ITransferTokenNodeConfig,
} from "@/electron/type";
import { isValuePresent } from "../configPath";
import { findToken, type Token, type TokenChain } from "../tokens";
import {
  defineCatalogEntry,
  checkRequiredFields,
  VARIABLE_NAME_RULE,
  outputVariableField,
} from "../defineEntry";
import {
  CatalogCategory,
  CatalogChain,
  type AgentFieldValues,
  type CatalogAdapterContext,
  type CatalogEntry,
  type FieldSpec,
} from "../types";
import {
  FIXED_ACTIONS,
  PRIVATE_KEY_VARIABLE,
  WALLET_ADDRESS_VARIABLE,
  commonDefaults,
  nodeEndpointGroupField,
} from "./common";

export const BALANCE_CHAINS = [
  CHAIN_TYPE.EVM,
  CHAIN_TYPE.SOLANA,
  CHAIN_TYPE.APTOS,
  CHAIN_TYPE.SUI,
];
const GAS_CHAINS = [CHAIN_TYPE.EVM, CHAIN_TYPE.APTOS, CHAIN_TYPE.SUI];

export const chainTypeField = (chains: CHAIN_TYPE[]): FieldSpec => ({
  path: "chainType",
  type: "enum",
  enum: chains,
  default: CHAIN_TYPE.EVM,
  description: "Blockchain family; must match the RPC group and token.",
  allowVariable: false,
});

export const tokenTypeField: FieldSpec = {
  path: "tokenType",
  type: "enum",
  enum: Object.values(TOKEN_TYPE),
  default: TOKEN_TYPE.NATIVE_TOKEN,
  description:
    "NATIVE_TOKEN (ETH, SOL, ...) or the chain's token kind: EVM_ERC20_TOKEN, SOLANA_TOKEN, APTOS_COIN, SUI_COIN.",
  allowVariable: false,
};

export const tokenAddressField: FieldSpec = {
  path: "tokenAddress",
  type: "address",
  description:
    "A symbol the app knows (USDC, USDT, DAI, WETH, ...), or the address from the user or a reference workflow; empty for NATIVE_TOKEN. Never write an address from memory.",
  allowVariable: true,
};

const TOKEN_TYPE_OF_CHAIN: Record<string, TOKEN_TYPE> = {
  [CHAIN_TYPE.EVM]: TOKEN_TYPE.EVM_ERC20_TOKEN,
  [CHAIN_TYPE.SOLANA]: TOKEN_TYPE.SOLANA_TOKEN,
  [CHAIN_TYPE.APTOS]: TOKEN_TYPE.APTOS_COIN,
  [CHAIN_TYPE.SUI]: TOKEN_TYPE.SUI_COIN,
};

// the token the agent wrote; on EVM the RPC group tells which chain it is
export const findNodeToken = (
  fields: AgentFieldValues,
  context: CatalogAdapterContext,
): Token | null => {
  const chainType = String(fields.chainType || CHAIN_TYPE.EVM);
  const chain =
    chainType === CHAIN_TYPE.EVM
      ? Number(context.evmChainIdByGroup?.[Number(fields.nodeEndpointGroupId)])
      : (chainType as TokenChain);
  return findToken(chain, fields.tokenAddress);
};

// a token the agent did not write or change needs no lookup
export const isTokenWritten = (
  fields: AgentFieldValues,
  savedConfig?: Record<string, unknown>,
): boolean =>
  isValuePresent(fields.tokenAddress) &&
  fields.tokenAddress !== savedConfig?.tokenAddress;

// "USDC" → its address and token type
export const resolveToken: CatalogEntry["adapter"] = async (
  fields,
  context,
  savedConfig,
) => {
  if (!isTokenWritten(fields, savedConfig)) {
    return { config: {}, needsInput: [] };
  }
  const token = findNodeToken(fields, context);
  if (!token) {
    return { config: { tokenAddress: "" }, needsInput: ["tokenAddress"] };
  }
  if (token.isNative) {
    return {
      config: { tokenType: TOKEN_TYPE.NATIVE_TOKEN, tokenAddress: "" },
      needsInput: [],
    };
  }
  // the type follows the address: with NATIVE_TOKEN the runner would send ETH
  return {
    config: {
      tokenType:
        TOKEN_TYPE_OF_CHAIN[String(fields.chainType || CHAIN_TYPE.EVM)],
      tokenAddress: token.address,
    },
    needsInput: [],
  };
};

// A token address is needed for every token type except the native one
export const checkTokenFields = (
  config: Record<string, unknown>,
  required: string[],
) => {
  const isNative =
    (_.get(config, "tokenType") || TOKEN_TYPE.NATIVE_TOKEN) ===
    TOKEN_TYPE.NATIVE_TOKEN;
  return checkRequiredFields(
    config,
    isNative ? required : [...required, "tokenAddress"],
  );
};

const getWalletBalance = defineCatalogEntry<IGetWalletBalanceNodeConfig>({
  type: WORKFLOW_TYPE.GET_WALLET_BALANCE,
  title: "Read a wallet's token balance into a variable",
  category: CatalogCategory.ONCHAIN,
  when: "Get the native or token balance of the profile's wallet (or any address) over RPC, no browser.",
  notWhen:
    "Not to read a balance shown on a dApp page (use CRAWL_TEXT). The value is in token units, e.g. 0.25.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    chainTypeField(BALANCE_CHAINS),
    tokenTypeField,
    tokenAddressField,
    {
      path: "walletAddress",
      type: "address",
      default: WALLET_ADDRESS_VARIABLE,
      description:
        "Address to check; keep {{WALLET_ADDRESS}} for the profile's own wallet.",
      allowVariable: true,
    },
    nodeEndpointGroupField(),
    outputVariableField("WALLET_BALANCE", "the balance (number, token units)"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "number",
    description: "Balance in token units",
  },
  required: ["chainType", "walletAddress", "nodeEndpointGroupId", "variable"],
  adapter: resolveToken,
  isConfigComplete: (config) =>
    checkTokenFields(config, [
      "chainType",
      "walletAddress",
      "nodeEndpointGroupId",
      "variable",
    ]),
  examples: [
    {
      description: "ETH balance of the profile wallet",
      fields: {
        chainType: "EVM",
        tokenType: "NATIVE_TOKEN",
        walletAddress: WALLET_ADDRESS_VARIABLE,
        nodeEndpointGroupId: 1,
        variable: "ETH_BALANCE",
      },
    },
  ],
});

export const NON_EVM_CHAIN_ID: Record<string, number> = {
  [CHAIN_TYPE.SOLANA]: CUSTOM_CHAIN_ID.SOLANA,
  [CHAIN_TYPE.SUI]: CUSTOM_CHAIN_ID.SUI,
  [CHAIN_TYPE.APTOS]: CUSTOM_CHAIN_ID.APTOS,
  [CHAIN_TYPE.TON]: CUSTOM_CHAIN_ID.TON,
};

export const isTokenPriceComplete = (config: Record<string, unknown>) => {
  if (_.get(config, "dataSource") === PRICE_DATA_SOURCE.COINGECKO) {
    return checkRequiredFields(config, [
      "dataSource",
      "coingeckoId",
      "variable",
    ]);
  }
  return checkRequiredFields(config, [
    "dataSource",
    "chainType",
    "chainId",
    "tokenAddress",
    "variable",
  ]);
};

const getTokenPrice = defineCatalogEntry<IGetTokenPriceNodeConfig>({
  type: WORKFLOW_TYPE.GET_TOKEN_PRICE,
  title: "Read a token's USD price into a variable",
  category: CatalogCategory.ONCHAIN,
  when: "Get a token's current USD price from DexScreener (by token address) or CoinGecko (by coin id), no browser.",
  notWhen:
    "Not to wait for a price target (use CHECK_TOKEN_PRICE in a LOOP). One price per run.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "dataSource",
      type: "enum",
      enum: Object.values(PRICE_DATA_SOURCE),
      default: PRICE_DATA_SOURCE.DEXSCREENER,
      description:
        "DEXSCREENER needs chainType, chainId and tokenAddress; COINGECKO needs coingeckoId.",
      allowVariable: false,
    },
    {
      path: "coingeckoId",
      type: "string",
      description: 'CoinGecko coin id, e.g. "ethereum" (COINGECKO only).',
      allowVariable: true,
    },
    chainTypeField(Object.values(CHAIN_TYPE)),
    {
      path: "chainId",
      type: "number",
      unit: "EVM chain id (1 = Ethereum, 8453 = Base)",
      description: "EVM only, DEXSCREENER only; set by code for other chains.",
      allowVariable: false,
    },
    {
      ...tokenAddressField,
      description: "Token address (DEXSCREENER only). Never guess an address.",
    },
    outputVariableField("TOKEN_PRICE", "the USD price (number)"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "number",
    description: "USD price",
  },
  required: ["dataSource", "variable"],
  adapter: async (fields) => {
    const chainType = fields.chainType as string | undefined;
    if (chainType && NON_EVM_CHAIN_ID[chainType] !== undefined) {
      return {
        config: { chainId: NON_EVM_CHAIN_ID[chainType] },
        needsInput: [],
      };
    }
    return { config: {}, needsInput: [] };
  },
  isConfigComplete: isTokenPriceComplete,
  examples: [
    {
      description: "ETH price from CoinGecko",
      fields: {
        dataSource: "COINGECKO",
        coingeckoId: "ethereum",
        variable: "ETH_PRICE",
      },
    },
  ],
});

const transferToken = defineCatalogEntry<ITransferTokenNodeConfig>({
  type: WORKFLOW_TYPE.TRANSFER_TOKEN,
  title:
    "Send native coins or tokens to an address (signs with the wallet's key)",
  category: CatalogCategory.ONCHAIN,
  when: "Transfer an amount from the profile's wallet to an address over RPC, no browser; stores the tx hash.",
  notWhen:
    "Never with a recipient the user did not give. Not for swaps (use a swap node). Moves funds on every run.",
  needsBrowser: false,
  movesFunds: true,
  agentFields: [
    chainTypeField(BALANCE_CHAINS),
    tokenTypeField,
    tokenAddressField,
    {
      path: "toAddress",
      type: "address",
      description:
        "Recipient, exactly as the user gave it (or a variable such as {{DEPOSIT_ADDRESS}}).",
      allowVariable: true,
    },
    {
      path: "amount",
      type: "string",
      description:
        'Amount in token units, e.g. "0.01" (not wei); may be a variable such as {{AMOUNT}}.',
      allowVariable: true,
    },
    nodeEndpointGroupField(),
    outputVariableField("TX_HASH_TRANSFER_TOKEN", "the transaction hash"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS, privateKey: PRIVATE_KEY_VARIABLE },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "text",
    description: "Transaction hash",
  },
  required: [
    "chainType",
    "toAddress",
    "amount",
    "nodeEndpointGroupId",
    "variable",
  ],
  adapter: resolveToken,
  isConfigComplete: (config) =>
    checkTokenFields(config, [
      "chainType",
      "toAddress",
      "amount",
      "nodeEndpointGroupId",
      "variable",
    ]),
  examples: [
    {
      description: "Send 0.01 ETH",
      fields: {
        chainType: "EVM",
        tokenType: "NATIVE_TOKEN",
        toAddress: "{{DEPOSIT_ADDRESS}}",
        amount: "0.01",
        nodeEndpointGroupId: 1,
        variable: "TX_HASH",
      },
    },
  ],
});

export const contractAddressField: FieldSpec = {
  path: "contractAddress",
  type: "address",
  description:
    "Contract address from the user or a reference workflow. Never guess one.",
  allowVariable: true,
};

export const contractAbiField: FieldSpec = {
  path: "contractAbi",
  type: "string",
  description:
    "Contract ABI as JSON text (at least the called method). Only from the user, an explorer the user named, or a reference workflow; never write one from memory.",
  allowVariable: false,
};

const contractMethodField: FieldSpec = {
  path: "method",
  type: "string",
  description: 'Method name exactly as in the ABI, e.g. "balanceOf".',
  allowVariable: false,
};

const listInputField: FieldSpec = {
  path: "listInput",
  type: "list",
  description:
    "Method arguments in ABI order, as text; may contain variables such as {{WALLET_ADDRESS}}.",
  allowVariable: true,
};

const readFromContract = defineCatalogEntry<IEVMReadFromContractNodeConfig>({
  type: WORKFLOW_TYPE.EVM_READ_FROM_CONTRACT,
  title: "Call a view method of an EVM contract",
  category: CatalogCategory.ONCHAIN,
  when: "Read data from an EVM contract (balanceOf, allowance, claimable amount) over RPC, no browser and no gas.",
  notWhen:
    "Not for methods that change state (use EVM_WRITE_TO_CONTRACT). Raw results are not formatted (wei, not ETH).",
  chain: CatalogChain.EVM,
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    contractAddressField,
    contractAbiField,
    contractMethodField,
    listInputField,
    {
      path: "listVariable",
      type: "list",
      description: `Variables that receive the result: one name, or one per returned value in order. ${VARIABLE_NAME_RULE}`,
      allowVariable: false,
    },
    nodeEndpointGroupField(),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "listVariable",
    type: "raw contract value(s)",
    description: "Method result(s)",
  },
  required: [
    "contractAddress",
    "contractAbi",
    "method",
    "listVariable",
    "nodeEndpointGroupId",
  ],
  examples: [
    {
      description: "Read the claimable amount",
      fields: {
        contractAddress: "{{CLAIM_CONTRACT}}",
        contractAbi:
          '[{"name":"claimable","type":"function","stateMutability":"view","inputs":[{"name":"account","type":"address"}],"outputs":[{"name":"","type":"uint256"}]}]',
        method: "claimable",
        listInput: [WALLET_ADDRESS_VARIABLE],
        listVariable: ["CLAIMABLE"],
        nodeEndpointGroupId: 1,
      },
    },
  ],
});

const writeToContract = defineCatalogEntry<IEVMWriteContractNodeConfig>({
  type: WORKFLOW_TYPE.EVM_WRITE_TO_CONTRACT,
  title:
    "Send a transaction to an EVM contract method (signs with the wallet's key)",
  category: CatalogCategory.ONCHAIN,
  when: "Call a state-changing contract method (claim, mint, approve) over RPC without a browser; stores the tx hash.",
  notWhen:
    "Never with an ABI or contract the user did not provide. Spends gas (and value) on every run.",
  chain: CatalogChain.EVM,
  needsBrowser: false,
  movesFunds: true,
  agentFields: [
    contractAddressField,
    contractAbiField,
    contractMethodField,
    listInputField,
    {
      path: "transactionConfig.nativeTokenAmount",
      type: "string",
      default: "0",
      description:
        'ETH (native) value sent with the call, in ETH units, written literally (variables are not replaced here). "0" for most calls.',
      allowVariable: false,
    },
    nodeEndpointGroupField(),
    outputVariableField(
      "TX_HASH_WRITE_TO_CONTRACT_EVM",
      "the transaction hash",
    ),
  ],
  // The form's defaults: legacy tx, estimated gas, wait for confirmation.
  fixedDefaults: {
    ...FIXED_ACTIONS,
    privateKey: PRIVATE_KEY_VARIABLE,
    "transactionConfig.transactionType": EVM_TRANSACTION_TYPE.LEGACY,
    "transactionConfig.gasLimit": "",
    "transactionConfig.isUseCustomGasLimit": false,
    "transactionConfig.gasPrice": "",
    "transactionConfig.isUseCustomGasPrice": false,
    "transactionConfig.shouldWaitTransactionComfirmed": true,
  },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "text",
    description: "Transaction hash",
  },
  required: [
    "contractAddress",
    "contractAbi",
    "method",
    "nodeEndpointGroupId",
    "variable",
  ],
  examples: [
    {
      description: "Claim rewards",
      fields: {
        contractAddress: "{{CLAIM_CONTRACT}}",
        contractAbi:
          '[{"name":"claim","type":"function","stateMutability":"nonpayable","inputs":[],"outputs":[]}]',
        method: "claim",
        listInput: [],
        "transactionConfig.nativeTokenAmount": "0",
        nodeEndpointGroupId: 1,
        variable: "CLAIM_TX_HASH",
      },
    },
  ],
});

const getGasPrice = defineCatalogEntry<IGetGasPriceNodeConfig>({
  type: WORKFLOW_TYPE.GET_GAS_PRICE,
  title: "Read the current gas price into a variable",
  category: CatalogCategory.ONCHAIN,
  when: "Get the chain's gas price over RPC, e.g. to skip a run when gas is high (with CHECK_CONDITION).",
  notWhen:
    "Not for Solana (no gas price provider). Units depend on the chain (gwei on EVM).",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    chainTypeField(GAS_CHAINS),
    nodeEndpointGroupField(),
    outputVariableField("GAS_PRICE", "the gas price (number)"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "number",
    description: "Gas price",
  },
  required: ["chainType", "nodeEndpointGroupId", "variable"],
  examples: [
    {
      description: "Gas on Ethereum",
      fields: {
        chainType: "EVM",
        nodeEndpointGroupId: 1,
        variable: "GAS_PRICE",
      },
    },
  ],
});

export const ONCHAIN_ENTRIES: CatalogEntry[] = [
  getWalletBalance,
  getTokenPrice,
  transferToken,
  readFromContract,
  writeToContract,
  getGasPrice,
];
