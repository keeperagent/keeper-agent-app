import _ from "lodash";
import {
  EVM_CHAIN_ID,
  EVM_TRANSACTION_TYPE,
  KYBERSWAP_CHAIN_KEY,
  WORKFLOW_TYPE,
} from "@/electron/constant";
import { DEFAULT_EXTENSION_TIMEOUT } from "@/electron/simulator/constant";
import type {
  ISwapCetusNodeConfig,
  ISwapJupiterNodeConfig,
  ISwapDflowNodeConfig,
  ISwapKyberswapNodeConfig,
  ISwapUniswapNodeConfig,
} from "@/electron/type";
import { defineCatalogEntry, outputVariableField } from "../defineEntry";
import { findToken, type TokenChain } from "../tokens";
import {
  CatalogCategory,
  CatalogChain,
  type CatalogAdapterResult,
  type CatalogEntry,
  type FieldSpec,
} from "../types";
import {
  FIXED_ACTIONS,
  PRIVATE_KEY_VARIABLE,
  commonDefaults,
  nodeEndpointGroupField,
} from "./common";

// Saved by every swap form: one transaction, the wallet's key, wait for confirmation.
const SWAP_FIXED = {
  ...FIXED_ACTIONS,
  privateKey: PRIVATE_KEY_VARIABLE,
  numberOfTrasaction: "1",
  "swapInput.shouldWaitTransactionComfirmed": true,
};

// EVM forms: decimals resolved at run time, estimated gas, legacy tx.
const EVM_SWAP_FIXED = {
  ...SWAP_FIXED,
  "swapInput.inputTokenDecimal": 0,
  "swapInput.outputTokenDecimal": 0,
  "swapInput.gasLimit": "",
  "swapInput.isUseCustomGasLimit": false,
  "swapInput.gasPrice": "",
  "swapInput.isUseCustomGasPrice": false,
  "swapInput.transactionType": EVM_TRANSACTION_TYPE.LEGACY,
};

// KyberSwap's address for the native coin (from the KyberSwap form).
const KYBERSWAP_NATIVE_ADDRESS = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";

const tokenField = (side: "input" | "output", what: string): FieldSpec => ({
  path: `swapInput.${side}TokenAddress`,
  type: "address",
  description: `${what}: a symbol from the token table (e.g. USDC, ETH) or the address the user gave. Never write an address from memory.`,
  allowVariable: false,
});

const amountField: FieldSpec = {
  path: "swapInput.amount",
  type: "string",
  description:
    'Amount of the input token in token units, e.g. "0.01" (not wei); may be a variable such as {{AMOUNT}}.',
  allowVariable: true,
};

const percentField = (
  path: string,
  defaultValue: number,
  description: string,
): FieldSpec => ({
  path,
  type: "number",
  unit: "percent (1 = 1%)",
  default: defaultValue,
  description,
  allowVariable: false,
});

const deadlineField: FieldSpec = {
  path: "swapInput.dealineInSecond",
  type: "duration",
  unit: "seconds",
  default: 10,
  description: "How long the swap transaction stays valid.",
  allowVariable: false,
};

type NativeMode =
  | "wrapped" // native coin = wrapped token address + native flag (Uniswap, PancakeSwap)
  | "kyberswap" // native coin = 0xeeee… + native flag
  | "address-only"; // the address is enough, no flag (Jupiter: wSOL, Cetus: 0x2::sui::SUI)

// Replaces token symbols with addresses; sets native flags where the form has them.
const resolveSwapTokens = (
  fields: Record<string, unknown>,
  chain: TokenChain,
  nativeMode: NativeMode,
  savedConfig?: Record<string, unknown>,
): CatalogAdapterResult => {
  const config: Record<string, unknown> = {};
  const needsInput: string[] = [];

  ["input", "output"].forEach((side) => {
    const addressPath = `swapInput.${side}TokenAddress`;
    const nativeFlagPath = `swapInput.is${side === "input" ? "Input" : "Output"}NativeToken`;
    const value = fields[addressPath];
    // the edit did not touch this token: native ETH is saved as the WETH
    // address, so only the saved flag tells them apart
    const isStillNative =
      Boolean(value) &&
      value === _.get(savedConfig, addressPath) &&
      _.get(savedConfig, nativeFlagPath) === true;
    const token = isStillNative
      ? { address: String(value), isNative: true }
      : findToken(chain, value);
    if (!token) {
      needsInput.push(addressPath);
    }
    const isNative = Boolean(token?.isNative);
    let address = token?.address || "";
    if (isNative && nativeMode === "kyberswap") {
      address = KYBERSWAP_NATIVE_ADDRESS;
    }
    config[addressPath] = address;
    if (nativeMode !== "address-only") {
      config[nativeFlagPath] = isNative;
    }
  });
  return { config, needsInput };
};

// Chains each form offers (SwapUniswap/config.ts).
const UNISWAP_CHAIN_IDS = [1, 4663, 42161, 10, 8453, 137, 56, 43114];
const PANCAKESWAP_CHAIN_IDS = [56, 1, 324, 42161, 59144, 8453, 204];

const poolField: FieldSpec = {
  path: "swapInput.poolAddress",
  type: "address",
  description:
    "Pool address (or bytes32 pool id for v4 / Infinity pools). Only from the user or a reference workflow; otherwise leave empty (needs input).",
  allowVariable: false,
};

const buildUniswapLikeEntry = (isPancakeswap: boolean): CatalogEntry => {
  const dexName = isPancakeswap ? "PancakeSwap" : "Uniswap";
  const listChainId = isPancakeswap ? PANCAKESWAP_CHAIN_IDS : UNISWAP_CHAIN_IDS;
  const defaultChainId = isPancakeswap ? 56 : 1;
  return defineCatalogEntry<ISwapUniswapNodeConfig>({
    type: isPancakeswap
      ? WORKFLOW_TYPE.SWAP_PANCAKESWAP
      : WORKFLOW_TYPE.SWAP_UNISWAP,
    title: `Swap tokens on ${dexName} through one pool (signs with the wallet's key)`,
    category: CatalogCategory.ONCHAIN,
    when: `Swap on ${dexName} over RPC without a browser when the user names the pool or gives its address.`,
    notWhen:
      "Without a known pool prefer SWAP_KYBERSWAP (it routes itself). Spends funds on every run.",
    chain: CatalogChain.EVM,
    needsBrowser: false,
    movesFunds: true,
    agentFields: [
      {
        path: "swapInput.chainId",
        type: "number",
        unit: `EVM chain id, one of ${listChainId.join(", ")}`,
        default: defaultChainId,
        description: `Chain of the pool; ${dexName} here supports ${listChainId.join(", ")}. When you change it, write both tokens again.`,
        allowVariable: false,
      },
      poolField,
      tokenField("input", "Token sold"),
      tokenField("output", "Token bought"),
      amountField,
      percentField("swapInput.slippage", 0.3, "Max slippage."),
      percentField(
        "swapInput.priceImpact",
        1,
        "Max price impact; the swap fails above it.",
      ),
      deadlineField,
      nodeEndpointGroupField("the same EVM chain"),
      outputVariableField("TX_HASH_SWAP_TOKEN", "the transaction hash"),
    ],
    fixedDefaults: {
      ...EVM_SWAP_FIXED,
      isUniswap: !isPancakeswap,
      isPancakeSwap: isPancakeswap,
    },
    commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
    version: "v1.1",
    outputVariable: {
      field: "variable",
      type: "text",
      description: "Swap transaction hash",
    },
    required: [
      "swapInput.chainId",
      "swapInput.poolAddress",
      "swapInput.inputTokenAddress",
      "swapInput.outputTokenAddress",
      "swapInput.amount",
      "nodeEndpointGroupId",
      "variable",
    ],
    adapter: async (fields, _context, savedConfig) => {
      const chainId = Number(fields["swapInput.chainId"] || defaultChainId);
      return resolveSwapTokens(fields, chainId, "wrapped", savedConfig);
    },
    examples: [
      {
        description: `Swap 0.01 ETH to USDC on ${dexName}`,
        fields: {
          "swapInput.chainId": isPancakeswap ? 8453 : 1,
          "swapInput.inputTokenAddress": "ETH",
          "swapInput.outputTokenAddress": "USDC",
          "swapInput.amount": "0.01",
          nodeEndpointGroupId: 1,
          variable: "SWAP_TX_HASH",
        },
      },
    ],
  });
};

const kyberswap = defineCatalogEntry<ISwapKyberswapNodeConfig>({
  type: WORKFLOW_TYPE.SWAP_KYBERSWAP,
  title:
    "Swap tokens on EVM through the KyberSwap aggregator (signs with the wallet's key)",
  category: CatalogCategory.ONCHAIN,
  when: "Default EVM swap over RPC without a browser: KyberSwap finds the route, no pool address needed.",
  notWhen:
    "Not for Solana (use SWAP_JUPITER) or Sui (use SWAP_CETUS). Spends funds on every run.",
  chain: CatalogChain.EVM,
  needsBrowser: false,
  movesFunds: true,
  agentFields: [
    {
      path: "swapInput.chainKey",
      type: "enum",
      enum: Object.values(KYBERSWAP_CHAIN_KEY),
      default: KYBERSWAP_CHAIN_KEY.ETHEREUM,
      description:
        "Chain to swap on. When you change it, write both tokens again.",
      allowVariable: false,
    },
    tokenField("input", "Token sold"),
    tokenField("output", "Token bought"),
    amountField,
    percentField("swapInput.slippage", 0.3, "Max slippage."),
    percentField(
      "swapInput.priceImpact",
      1,
      "Max price impact; the swap fails above it.",
    ),
    { ...deadlineField, default: 120 },
    nodeEndpointGroupField("the same EVM chain"),
    outputVariableField("TX_HASH_SWAP_KYBERSWAP", "the transaction hash"),
  ],
  fixedDefaults: { ...EVM_SWAP_FIXED },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "text",
    description: "Swap transaction hash",
  },
  required: [
    "swapInput.chainKey",
    "swapInput.inputTokenAddress",
    "swapInput.outputTokenAddress",
    "swapInput.amount",
    "nodeEndpointGroupId",
    "variable",
  ],
  adapter: async (fields, _context, savedConfig) => {
    const chainKey = String(
      fields["swapInput.chainKey"] || KYBERSWAP_CHAIN_KEY.ETHEREUM,
    );
    return resolveSwapTokens(
      fields,
      EVM_CHAIN_ID[chainKey],
      "kyberswap",
      savedConfig,
    );
  },
  examples: [
    {
      description: "Swap 0.01 ETH to USDC on Base",
      fields: {
        "swapInput.chainKey": "base",
        "swapInput.inputTokenAddress": "ETH",
        "swapInput.outputTokenAddress": "USDC",
        "swapInput.amount": "0.01",
        nodeEndpointGroupId: 1,
        variable: "SWAP_TX_HASH",
      },
    },
  ],
});

const jupiter = defineCatalogEntry<ISwapJupiterNodeConfig>({
  type: WORKFLOW_TYPE.SWAP_JUPITER,
  title: "Swap tokens on Solana through Jupiter (signs with the wallet's key)",
  category: CatalogCategory.ONCHAIN,
  when: "Swap on Solana over RPC without a browser; Jupiter finds the route, no pool needed.",
  notWhen: "Solana only. Spends funds on every run.",
  chain: CatalogChain.SOLANA,
  needsBrowser: false,
  movesFunds: true,
  agentFields: [
    tokenField("input", "Token sold (mint)"),
    tokenField("output", "Token bought (mint)"),
    amountField,
    percentField("swapInput.slippagePercentage", 0.3, "Max slippage."),
    percentField(
      "swapInput.maxPriceImpactPercentage",
      1,
      "Max price impact; the swap fails above it.",
    ),
    nodeEndpointGroupField("Solana"),
    outputVariableField("TX_HASH_SWAP_JUPITER", "the transaction hash"),
  ],
  fixedDefaults: {
    ...SWAP_FIXED,
    "swapInput.inputTokenDecimals": 0,
    "swapInput.pritorityFeeMicroLamport": "10000",
  },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "text",
    description: "Swap transaction signature",
  },
  required: [
    "swapInput.inputTokenAddress",
    "swapInput.outputTokenAddress",
    "swapInput.amount",
    "nodeEndpointGroupId",
    "variable",
  ],
  adapter: async (fields) =>
    resolveSwapTokens(fields, CatalogChain.SOLANA, "address-only"),
  examples: [
    {
      description: "Swap 0.1 SOL to USDC",
      fields: {
        "swapInput.inputTokenAddress": "SOL",
        "swapInput.outputTokenAddress": "USDC",
        "swapInput.amount": "0.1",
        nodeEndpointGroupId: 1,
        variable: "SWAP_TX_HASH",
      },
    },
  ],
});

const dflow = defineCatalogEntry<ISwapDflowNodeConfig>({
  type: WORKFLOW_TYPE.SWAP_DFLOW,
  title: "Swap tokens on Solana through DFlow (signs with the wallet's key)",
  category: CatalogCategory.ONCHAIN,
  when: "Swap on Solana through DFlow, only when the user asks for DFlow.",
  notWhen: "Solana only. Spends funds on every run.",
  chain: CatalogChain.SOLANA,
  needsBrowser: false,
  movesFunds: true,
  agentFields: [
    tokenField("input", "Token sold (mint)"),
    tokenField("output", "Token bought (mint)"),
    amountField,
    percentField("swapInput.slippagePercentage", 0.3, "Max slippage."),
    percentField(
      "swapInput.maxPriceImpactPercentage",
      1,
      "Max price impact; the swap fails above it.",
    ),
    nodeEndpointGroupField("Solana"),
    outputVariableField("TX_HASH_SWAP_DFLOW", "the transaction hash"),
  ],
  fixedDefaults: {
    ...SWAP_FIXED,
    "swapInput.inputTokenDecimals": 0,
    "swapInput.pritorityFeeMicroLamport": "10000",
  },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "text",
    description: "Swap transaction signature",
  },
  required: [
    "swapInput.inputTokenAddress",
    "swapInput.outputTokenAddress",
    "swapInput.amount",
    "nodeEndpointGroupId",
    "variable",
  ],
  adapter: async (fields) =>
    resolveSwapTokens(fields, CatalogChain.SOLANA, "address-only"),
  examples: [
    {
      description: "Swap 0.1 SOL to USDC",
      fields: {
        "swapInput.inputTokenAddress": "SOL",
        "swapInput.outputTokenAddress": "USDC",
        "swapInput.amount": "0.1",
        nodeEndpointGroupId: 1,
        variable: "SWAP_TX_HASH",
      },
    },
  ],
});

const cetus = defineCatalogEntry<ISwapCetusNodeConfig>({
  type: WORKFLOW_TYPE.SWAP_CETUS,
  title:
    "Swap tokens on Sui through a Cetus pool (signs with the wallet's key)",
  category: CatalogCategory.ONCHAIN,
  when: "Swap on Sui over RPC without a browser when the user gives the Cetus pool.",
  notWhen: "Sui only; needs the pool address. Spends funds on every run.",
  chain: CatalogChain.SUI,
  needsBrowser: false,
  movesFunds: true,
  agentFields: [
    {
      ...poolField,
      path: "swapInput.poolAddress",
      description:
        "Cetus pool id. Only from the user or a reference workflow; otherwise leave empty (needs input).",
    },
    tokenField("input", "Coin sold (coin type)"),
    tokenField("output", "Coin bought (coin type)"),
    amountField,
    percentField("swapInput.slippagePercentage", 0.3, "Max slippage."),
    percentField(
      "swapInput.priceImpactPercentage",
      1,
      "Max price impact; the swap fails above it.",
    ),
    nodeEndpointGroupField("Sui"),
    outputVariableField("TX_HASH_SWAP_CETUS", "the transaction hash"),
  ],
  fixedDefaults: { ...SWAP_FIXED, "swapInput.gasPrice": "0" },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "text",
    description: "Swap transaction digest",
  },
  required: [
    "swapInput.poolAddress",
    "swapInput.inputTokenAddress",
    "swapInput.outputTokenAddress",
    "swapInput.amount",
    "nodeEndpointGroupId",
    "variable",
  ],
  adapter: async (fields) =>
    resolveSwapTokens(fields, CatalogChain.SUI, "address-only"),
  examples: [
    {
      description: "Swap 1 SUI to USDC",
      fields: {
        "swapInput.inputTokenAddress": "SUI",
        "swapInput.outputTokenAddress": "USDC",
        "swapInput.amount": "1",
        nodeEndpointGroupId: 1,
        variable: "SWAP_TX_HASH",
      },
    },
  ],
});

export const SWAP_ENTRIES: CatalogEntry[] = [
  buildUniswapLikeEntry(false),
  buildUniswapLikeEntry(true),
  kyberswap,
  jupiter,
  dflow,
  cetus,
];
