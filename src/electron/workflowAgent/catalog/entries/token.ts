import _ from "lodash";
import {
  CHAIN_TYPE,
  COMPARISION_EXPRESSION,
  CONTRACT_SNIPER_MODE,
  CURRENT_TOKEN_MARKETCAP,
  CURRENT_TOKEN_PRICE,
  EVM_TRANSACTION_TYPE,
  PRICE_DATA_SOURCE,
  SELECT_CHAIN_OUTPUT,
  SELECT_TOKEN_OUTPUT,
  SNIPE_CONTRACT_BLOCK_NUMBER,
  SNIPE_CONTRACT_CONTRACT_ADDRESS,
  SNIPE_CONTRACT_LOG_INDEX,
  SNIPE_CONTRACT_TX_HASH,
  WORKFLOW_TYPE,
} from "@/electron/constant";
import {
  DEFAULT_TIMEOUT,
  DEFAULT_EXTENSION_TIMEOUT,
} from "@/electron/simulator/constant";
import type {
  IApproveRevokeEVMNodeConfig,
  ICheckMarketcapNodeConfig,
  ICheckTokenPriceNodeConfig,
  IConvertTokenAmountNodeConfig,
  IEVMSnipeContractNodeConfig,
  IExecuteTransactionNodeConfig,
  IGenerateVanityAddressNodeConfig,
  IGetPriorityFeeNodeConfig,
  ILaunchTokenPumpfunNodeConfig,
  IClaimCreatorFeePumpfunNodeConfig,
  ISelectChainNodeConfig,
  ISelectTokenNodeConfig,
} from "@/electron/type";
import { isValuePresent } from "../configPath";
import {
  checkRequiredFields,
  defineCatalogEntry,
  outputVariableField,
  VARIABLE_NAME_RULE,
} from "../defineEntry";
import {
  CatalogCategory,
  CatalogChain,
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
import {
  BALANCE_CHAINS,
  NON_EVM_CHAIN_ID,
  chainTypeField,
  checkTokenFields,
  contractAbiField,
  contractAddressField,
  findNodeToken,
  isTokenPriceComplete,
  isTokenWritten,
  resolveToken,
  tokenAddressField,
  tokenTypeField,
} from "./onchain";

const priceTargetFields = (what: string): FieldSpec[] => [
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
    allowVariable: false,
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
    allowVariable: false,
  },
  {
    path: "compareCondition",
    type: "enum",
    enum: Object.values(COMPARISION_EXPRESSION),
    description: `How to compare the ${what} with compareValue.`,
    allowVariable: false,
  },
  {
    path: "compareValue",
    type: "number",
    unit: "USD",
    description: `Target ${what}, from the user.`,
    allowVariable: false,
  },
  {
    path: "timeFrame",
    type: "duration",
    unit: "seconds",
    default: 180,
    description:
      "The condition must hold for this long before the result is TRUE; until then it is FALSE.",
    allowVariable: false,
  },
  {
    path: "poolInterval",
    type: "duration",
    unit: "seconds",
    default: 5,
    description: "Time between two price reads in the background.",
    allowVariable: false,
  },
];

const resolveChainId = async (fields: Record<string, unknown>) => {
  const chainId = NON_EVM_CHAIN_ID[String(fields.chainType || "")];
  return {
    config: chainId === undefined ? {} : { chainId },
    needsInput: [],
  };
};

const isPriceTargetComplete = (config: Record<string, unknown>) => {
  const missing = [
    ...isTokenPriceComplete(config).missing,
    ...checkRequiredFields(config, ["compareCondition", "compareValue"])
      .missing,
  ];
  return { ok: missing.length === 0, missing };
};

const checkTokenPrice = defineCatalogEntry<ICheckTokenPriceNodeConfig>({
  type: WORKFLOW_TYPE.CHECK_TOKEN_PRICE,
  title: "Check whether a token's price stayed past a target",
  category: CatalogCategory.ONCHAIN,
  when: "Wait for a price target: put it in a LOOP with a CHECK_CONDITION on its TRUE/FALSE result.",
  notWhen:
    "It does not wait by itself: a single run gives FALSE, as prices are collected in the background. For the price only, use GET_TOKEN_PRICE.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    ...priceTargetFields("price"),
    outputVariableField(
      "CHECK_PRICE_RESULT",
      "TRUE when the price met the condition for the whole time frame, else FALSE",
    ),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "boolean",
    description: "TRUE or FALSE (text)",
  },
  extraOutputs: [
    { name: CURRENT_TOKEN_PRICE, description: "Last price read, in USD" },
  ],
  required: ["dataSource", "compareCondition", "compareValue", "variable"],
  adapter: resolveChainId,
  isConfigComplete: isPriceTargetComplete,
  examples: [
    {
      description: "ETH above 5000 USD for 3 minutes",
      fields: {
        dataSource: "COINGECKO",
        coingeckoId: "ethereum",
        compareCondition: "LARGER",
        compareValue: 5000,
        timeFrame: 180,
        variable: "CHECK_PRICE_RESULT",
      },
    },
  ],
});

const checkMarketcap = defineCatalogEntry<ICheckMarketcapNodeConfig>({
  type: WORKFLOW_TYPE.CHECK_MARKETCAP,
  title: "Check whether a token's market cap stayed past a target",
  category: CatalogCategory.ONCHAIN,
  when: "Wait for a market cap target: put it in a LOOP with a CHECK_CONDITION on its TRUE/FALSE result.",
  notWhen:
    "It does not wait by itself: a single run gives FALSE, as values are collected in the background. For a price target use CHECK_TOKEN_PRICE.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    ...priceTargetFields("market cap"),
    outputVariableField(
      "CHECK_MARKETCAP_RESULT",
      "TRUE when the market cap met the condition for the whole time frame, else FALSE",
    ),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "boolean",
    description: "TRUE or FALSE (text)",
  },
  extraOutputs: [
    { name: CURRENT_TOKEN_PRICE, description: "Last price read, in USD" },
    {
      name: CURRENT_TOKEN_MARKETCAP,
      description: "Last market cap read, in USD",
    },
  ],
  required: ["dataSource", "compareCondition", "compareValue", "variable"],
  adapter: resolveChainId,
  isConfigComplete: isPriceTargetComplete,
  examples: [
    {
      description: "Market cap above 1,000,000 USD",
      fields: {
        dataSource: "COINGECKO",
        coingeckoId: "ethereum",
        compareCondition: "LARGER",
        compareValue: 1000000,
        variable: "CHECK_MARKETCAP_RESULT",
      },
    },
  ],
});

const ownWalletField: FieldSpec = {
  path: "walletAddress",
  type: "address",
  default: WALLET_ADDRESS_VARIABLE,
  description:
    "Address whose balances are read; keep {{WALLET_ADDRESS}} for the profile's own wallet.",
  allowVariable: true,
};

const selectToken = defineCatalogEntry<ISelectTokenNodeConfig>({
  type: WORKFLOW_TYPE.SELECT_TOKEN,
  title: "Pick a token the wallet holds enough of (EVM)",
  category: CatalogCategory.ONCHAIN,
  when: "Choose at random one ERC-20 token of a list whose balance is above its minimum, e.g. to decide what to swap.",
  notWhen:
    "Not for native coins, and not to read one balance (use GET_WALLET_BALANCE). For tokens on several chains use SELECT_CHAIN.",
  chain: CatalogChain.EVM,
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    ownWalletField,
    nodeEndpointGroupField(),
    {
      path: "listOption",
      type: "list",
      itemKeys: ["tokenName", "tokenAddress", "minimumAmount"],
      description:
        'Tokens to choose from: {tokenName, tokenAddress, minimumAmount}, amount as text in token units, e.g. "10". Never guess an address.',
      allowVariable: false,
    },
  ],
  fixedDefaults: { ...FIXED_ACTIONS, chainType: CHAIN_TYPE.EVM },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  extraOutputs: [
    {
      name: SELECT_TOKEN_OUTPUT.SELECTED_TOKEN_NAME,
      description: "Name of the picked token",
    },
    {
      name: SELECT_TOKEN_OUTPUT.SELECTED_TOKEN_ADDRESS,
      description: "Address of the picked token",
    },
  ],
  required: ["walletAddress", "nodeEndpointGroupId", "listOption"],
  examples: [
    {
      description: "USDC if the wallet holds more than 10",
      fields: {
        walletAddress: WALLET_ADDRESS_VARIABLE,
        nodeEndpointGroupId: 1,
        listOption: [
          {
            tokenName: "USDC",
            tokenAddress: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
            minimumAmount: "10",
          },
        ],
      },
    },
  ],
});

const selectChain = defineCatalogEntry<ISelectChainNodeConfig>({
  type: WORKFLOW_TYPE.SELECT_CHAIN,
  title: "Pick an EVM chain where the wallet holds enough of a token",
  category: CatalogCategory.ONCHAIN,
  when: "Choose at random one chain of a list where the ERC-20 balance is above its minimum, e.g. before bridging.",
  notWhen:
    "Not for native coins or non-EVM chains. For several tokens on one chain use SELECT_TOKEN.",
  chain: CatalogChain.EVM,
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    ownWalletField,
    {
      path: "listOption",
      type: "list",
      itemKeys: [
        "chainName",
        "tokenName",
        "tokenAddress",
        "minimumAmount",
        "nodeEndpointGroupId",
        "chainType",
      ],
      description:
        "Chains to choose from: {chainName, tokenName, tokenAddress, minimumAmount (text, token units), nodeEndpointGroupId (from list_node_endpoint_groups)}. Never guess an address; chainType is set by code.",
      allowVariable: false,
    },
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  extraOutputs: [
    {
      name: SELECT_CHAIN_OUTPUT.SELECTED_CHAIN_NAME,
      description: "Name of the picked chain",
    },
    {
      name: SELECT_CHAIN_OUTPUT.SELECTED_CHAIN_TOKEN_NAME,
      description: "Token name on the picked chain",
    },
    {
      name: SELECT_CHAIN_OUTPUT.SELECTED_CHAIN_TOKEN_ADDRESS,
      description: "Token address on the picked chain",
    },
  ],
  required: ["walletAddress", "listOption"],
  adapter: async (fields) => {
    if (!Array.isArray(fields.listOption)) {
      return { config: {}, needsInput: [] };
    }
    const listOption = fields.listOption.map((option) => ({
      ...option,
      chainType: CHAIN_TYPE.EVM,
    }));
    return {
      config: { listOption } as Partial<ISelectChainNodeConfig>,
      needsInput: [],
    };
  },
  examples: [
    {
      description: "The chain where the wallet holds more than 10 USDC",
      fields: {
        walletAddress: WALLET_ADDRESS_VARIABLE,
        listOption: [
          {
            chainName: "Ethereum",
            tokenName: "USDC",
            tokenAddress: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
            minimumAmount: "10",
            nodeEndpointGroupId: 1,
          },
        ],
      },
    },
  ],
});

const convertTokenAmount = defineCatalogEntry<IConvertTokenAmountNodeConfig>({
  type: WORKFLOW_TYPE.CONVERT_TOKEN_AMOUNT,
  title: "Convert a raw onchain amount to token units",
  category: CatalogCategory.ONCHAIN,
  when: 'Turn a raw amount from a contract or event ("1500000") into token units (1.5), using the token\'s decimals.',
  notWhen:
    "Not after GET_WALLET_BALANCE (already token units). It does not convert token units back to raw.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "rawAmount",
      type: "string",
      description: "Raw amount in the smallest unit, usually a variable.",
      allowVariable: true,
    },
    chainTypeField(BALANCE_CHAINS),
    tokenTypeField,
    tokenAddressField,
    nodeEndpointGroupField(),
    outputVariableField("TOKEN_AMOUNT", "the amount in token units (number)"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "number",
    description: "Amount in token units",
  },
  required: ["rawAmount", "chainType", "nodeEndpointGroupId", "variable"],
  adapter: resolveToken,
  isConfigComplete: (config) =>
    checkTokenFields(config, [
      "rawAmount",
      "chainType",
      "nodeEndpointGroupId",
      "variable",
    ]),
  examples: [
    {
      description: "Raw wei to ETH",
      fields: {
        rawAmount: "{{RAW_AMOUNT}}",
        chainType: "EVM",
        tokenType: "NATIVE_TOKEN",
        nodeEndpointGroupId: 1,
        variable: "TOKEN_AMOUNT",
      },
    },
  ],
});

const approveRevokeToken = defineCatalogEntry<IApproveRevokeEVMNodeConfig>({
  type: WORKFLOW_TYPE.EVM_APPROVE_REVOKE_TOKEN,
  title: "Approve a contract to spend an ERC-20 token, or revoke it",
  category: CatalogCategory.ONCHAIN,
  when: "Give a spender contract an allowance before EVM_WRITE_TO_CONTRACT needs it, or remove an old one.",
  notWhen:
    "Not before the swap nodes (they approve themselves) or a dApp popup. Never with a spender the user did not give.",
  chain: CatalogChain.EVM,
  needsBrowser: false,
  movesFunds: true,
  agentFields: [
    {
      ...tokenAddressField,
      description:
        "ERC-20 token: a symbol the app knows (USDC, USDT, DAI, WETH, ...) or the address the user gave. Never write an address from memory.",
    },
    {
      path: "spenderAddress",
      type: "address",
      description:
        "Contract that may spend the token, from the user or the contract's own docs. Never guess it.",
      allowVariable: true,
    },
    {
      path: "amount",
      type: "string",
      description:
        'Allowance as text in token units, e.g. "10". Not needed when unlimited or revoking.',
      allowVariable: true,
    },
    {
      path: "isUnlimitedAmount",
      type: "boolean",
      default: false,
      description:
        "true: no limit. Only when the user asks for it; prefer the needed amount.",
      allowVariable: false,
    },
    {
      path: "isRevoke",
      type: "boolean",
      default: false,
      description: "true: set the allowance back to 0.",
      allowVariable: false,
    },
    nodeEndpointGroupField(),
    outputVariableField(
      "TX_HASH_APPROVE_OR_REVOKE_TOKEN_EVM",
      "the transaction hash (empty when the allowance is already enough)",
    ),
  ],
  fixedDefaults: {
    ...FIXED_ACTIONS,
    privateKey: PRIVATE_KEY_VARIABLE,
    gasPrice: "",
  },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "string",
    description: "Transaction hash",
  },
  required: [
    "tokenAddress",
    "spenderAddress",
    "nodeEndpointGroupId",
    "variable",
  ],
  adapter: async (fields, context, savedConfig) => {
    if (!isTokenWritten(fields, savedConfig)) {
      return { config: {}, needsInput: [] };
    }
    const token = findNodeToken(fields, context);
    // ETH itself needs no approval
    if (!token || token.isNative) {
      return { config: { tokenAddress: "" }, needsInput: ["tokenAddress"] };
    }
    return { config: { tokenAddress: token.address }, needsInput: [] };
  },
  isConfigComplete: (config) => {
    const isAmountFree =
      _.get(config, "isUnlimitedAmount") === true ||
      _.get(config, "isRevoke") === true;
    const required = [
      "tokenAddress",
      "spenderAddress",
      "nodeEndpointGroupId",
      "variable",
    ];
    return checkRequiredFields(
      config,
      isAmountFree ? required : [...required, "amount"],
    );
  },
  examples: [
    {
      description: "Allow a contract to spend 10 tokens",
      fields: {
        tokenAddress: "{{TOKEN_ADDRESS}}",
        spenderAddress: "{{SPENDER_ADDRESS}}",
        amount: "10",
        nodeEndpointGroupId: 1,
        variable: "APPROVE_TX_HASH",
      },
    },
  ],
});

const executeTransaction = defineCatalogEntry<IExecuteTransactionNodeConfig>({
  type: WORKFLOW_TYPE.EXECUTE_TRANSACTION,
  title: "Sign and send a ready-made transaction",
  category: CatalogCategory.ONCHAIN,
  when: "Send transaction data an API built for this wallet (e.g. from HTTP_REQUEST); stores the tx hash.",
  notWhen:
    "Never with data you wrote or an unknown source: it is signed as it is. Use swap, transfer or contract nodes when one fits.",
  needsBrowser: false,
  movesFunds: true,
  agentFields: [
    chainTypeField([CHAIN_TYPE.EVM, CHAIN_TYPE.SOLANA]),
    {
      path: "toAddress",
      type: "address",
      description:
        "Contract or address the transaction goes to (EVM only), from the same source as the data.",
      allowVariable: true,
    },
    {
      path: "transactionData",
      type: "string",
      description:
        "Transaction data: hex for EVM, base64 for Solana; usually a variable an earlier node set.",
      allowVariable: true,
    },
    {
      path: "transactionValue",
      type: "string",
      default: "0",
      description:
        'Native coin sent along, in wei as text (EVM only); "0" for none.',
      allowVariable: true,
    },
    nodeEndpointGroupField(),
    outputVariableField("TX_HASH_EXECUTE_TRANSACTION", "the transaction hash"),
  ],
  fixedDefaults: {
    ...FIXED_ACTIONS,
    privateKey: PRIVATE_KEY_VARIABLE,
    gasLimit: "",
    gasPrice: "",
    shouldWaitTransactionComfirmed: true,
    transactionType: EVM_TRANSACTION_TYPE.LEGACY,
  },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "string",
    description: "Transaction hash",
  },
  required: ["chainType", "transactionData", "nodeEndpointGroupId", "variable"],
  isConfigComplete: (config) => {
    const required = [
      "chainType",
      "transactionData",
      "nodeEndpointGroupId",
      "variable",
    ];
    return checkRequiredFields(
      config,
      _.get(config, "chainType") === CHAIN_TYPE.EVM
        ? [...required, "toAddress"]
        : required,
    );
  },
  examples: [
    {
      description: "Send the transaction an API returned",
      fields: {
        chainType: "EVM",
        toAddress: "{{TX_TO}}",
        transactionData: "{{TX_DATA}}",
        transactionValue: "{{TX_VALUE}}",
        nodeEndpointGroupId: 1,
        variable: "TX_HASH",
      },
    },
  ],
});

const snipeContract = defineCatalogEntry<IEVMSnipeContractNodeConfig>({
  type: WORKFLOW_TYPE.EVM_SNIPE_CONTRACT,
  title: "Wait for an event of an EVM contract",
  category: CatalogCategory.ONCHAIN,
  when: "Pause until a contract emits an event (new pool, mint open, ...), then save the event's values to variables.",
  notWhen:
    "Not to read a contract once (use EVM_READ_FROM_CONTRACT). It buys nothing itself, and it waits until the event comes.",
  chain: CatalogChain.EVM,
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      ...contractAddressField,
      path: "input.contractAddress",
      allowVariable: false,
    },
    {
      ...contractAbiField,
      description:
        "Contract ABI as JSON text with the event. Only from the user, an explorer the user named, or a reference workflow; never write one from memory.",
    },
    {
      path: "eventName",
      type: "string",
      description: 'Name of the event in the ABI, e.g. "PairCreated".',
      allowVariable: false,
    },
    {
      path: "input.listVariable",
      type: "list",
      description: `One variable name per event parameter, in the ABI's order, e.g. ["TOKEN_A", "TOKEN_B"]. ${VARIABLE_NAME_RULE}`,
      allowVariable: false,
    },
    {
      path: "isStartFromCurrentBlock",
      type: "boolean",
      default: true,
      description:
        "true: only new events. false: search from input.fromBlock to input.toBlock.",
      allowVariable: false,
    },
    {
      path: "input.fromBlock",
      type: "number",
      unit: "block number",
      description: "First block (only when isStartFromCurrentBlock is false).",
      allowVariable: false,
    },
    {
      path: "input.toBlock",
      type: "number",
      unit: "block number",
      description: "Last block (only when isStartFromCurrentBlock is false).",
      allowVariable: false,
    },
    {
      path: "input.blockStep",
      type: "number",
      unit: "blocks per request",
      default: 1,
      description: "Blocks read at once; raise it to search a long range.",
      allowVariable: false,
    },
    {
      path: "input.confirmationBlock",
      type: "number",
      unit: "blocks",
      default: 0,
      description: "Blocks to wait before an event counts; 0 is the fastest.",
      allowVariable: false,
    },
    {
      path: "input.maxEventAge",
      type: "number",
      unit: "seconds",
      description:
        "Skip events older than this; leave empty to keep all (only when isStartFromCurrentBlock is true).",
      allowVariable: false,
    },
    {
      path: "input.profileMode",
      type: "enum",
      enum: Object.values(CONTRACT_SNIPER_MODE),
      default: CONTRACT_SNIPER_MODE.ONE_EVENT_ALL_PROFILE,
      description:
        "ONE_EVENT_ALL_PROFILE: each event wakes every profile; ONE_EVENT_ONE_PROFILE: each event wakes one profile.",
      allowVariable: false,
    },
    nodeEndpointGroupField(),
  ],
  fixedDefaults: {
    ...FIXED_ACTIONS,
    "input.eventAbi": "",
    "input.listNodeEndpoint": [],
  } as Record<string, unknown>,
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "input.listVariable",
    type: "list",
    description: "The event's parameters",
  },
  extraOutputs: [
    { name: SNIPE_CONTRACT_TX_HASH, description: "Transaction of the event" },
    { name: SNIPE_CONTRACT_BLOCK_NUMBER, description: "Block of the event" },
    { name: SNIPE_CONTRACT_LOG_INDEX, description: "Position in the block" },
    {
      name: SNIPE_CONTRACT_CONTRACT_ADDRESS,
      description: "Contract that emitted it",
    },
  ],
  required: [
    "input.contractAddress",
    "contractAbi",
    "eventName",
    "input.listVariable",
    "nodeEndpointGroupId",
  ],
  // the runner starts from the newest block when both are 0
  adapter: async (fields) => {
    if (fields.isStartFromCurrentBlock === false) {
      return { config: {}, needsInput: [] };
    }
    const config: Record<string, unknown> = {
      "input.fromBlock": 0,
      "input.toBlock": 0,
    };
    return { config, needsInput: [] };
  },
  isConfigComplete: (config) => {
    const required = [
      "input.contractAddress",
      "contractAbi",
      "eventName",
      "input.listVariable",
      "nodeEndpointGroupId",
    ];
    return checkRequiredFields(
      config,
      _.get(config, "isStartFromCurrentBlock") === false
        ? [...required, "input.fromBlock", "input.toBlock"]
        : required,
    );
  },
  examples: [
    {
      description: "Wait for a new pair",
      fields: {
        "input.contractAddress": "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f",
        contractAbi: "<ABI JSON from the user>",
        eventName: "PairCreated",
        "input.listVariable": ["TOKEN_A", "TOKEN_B", "PAIR", "PAIR_COUNT"],
        nodeEndpointGroupId: 1,
      },
    },
  ],
});

const DEFAULT_PRIORITY_FEE_ACCOUNTS =
  "CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK,675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8";

const getPriorityFee = defineCatalogEntry<IGetPriorityFeeNodeConfig>({
  type: WORKFLOW_TYPE.GET_PRIORITY_FEE,
  title: "Read Solana's current priority fee",
  category: CatalogCategory.ONCHAIN,
  when: "Check how busy Solana is before an expensive step, e.g. skip or wait when the fee is high.",
  notWhen:
    "Not for EVM gas (use GET_GAS_PRICE). SWAP_JUPITER and the other swap nodes handle their own fees.",
  chain: CatalogChain.SOLANA,
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "accounts",
      type: "string",
      default: DEFAULT_PRIORITY_FEE_ACCOUNTS,
      description:
        "Program or pool accounts to look at, separated by commas. Keep the default unless the user gave some.",
      allowVariable: false,
    },
    nodeEndpointGroupField(),
    outputVariableField("SOLANA_PRIORITY_FEE", "the priority fee (number)"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "number",
    description: "Priority fee in microLamports per compute unit",
  },
  required: ["nodeEndpointGroupId", "variable"],
  examples: [
    {
      description: "Current priority fee",
      fields: { nodeEndpointGroupId: 7, variable: "SOLANA_PRIORITY_FEE" },
    },
  ],
});

const generateVanityAddress =
  defineCatalogEntry<IGenerateVanityAddressNodeConfig>({
    type: WORKFLOW_TYPE.GENERATE_VANITY_ADDRESS,
    title: "Generate a Solana address with chosen first or last letters",
    category: CatalogCategory.ONCHAIN,
    when: "Create a new Solana keypair whose address starts or ends with given letters, e.g. for LAUNCH_TOKEN_PUMPFUN.",
    notWhen:
      "Not a wallet for the profile's funds. Slow: each extra letter takes about 58 times longer, so keep it to 3-4 letters in total.",
    chain: CatalogChain.SOLANA,
    needsBrowser: false,
    movesFunds: false,
    agentFields: [
      {
        path: "prefix",
        type: "string",
        description:
          "First letters of the address (case-sensitive). Base58 only: no 0, O, I or l.",
        allowVariable: false,
      },
      {
        path: "suffix",
        type: "string",
        description:
          "Last letters of the address (case-sensitive). Base58 only: no 0, O, I or l.",
        allowVariable: false,
      },
      outputVariableField(
        "VANITY_ADDRESS",
        "the new address",
        "variableToSaveAddress",
      ),
      outputVariableField(
        "VANITY_PRIVATE_KEY",
        "its private key (a secret: only for fields that ask for a key)",
        "variableToSavePrivateKey",
      ),
    ],
    fixedDefaults: { ...FIXED_ACTIONS },
    commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT * 10),
    version: "v1.1",
    outputVariable: {
      field: "variableToSaveAddress",
      type: "string",
      description: "The new address",
    },
    extraOutputs: [
      {
        field: "variableToSavePrivateKey",
        description: "Private key of the new address (secret)",
      },
    ],
    required: ["variableToSaveAddress", "variableToSavePrivateKey"],
    isConfigComplete: (config) => {
      const hasLetters =
        isValuePresent(_.get(config, "prefix")) ||
        isValuePresent(_.get(config, "suffix"));
      const required = ["variableToSaveAddress", "variableToSavePrivateKey"];
      return checkRequiredFields(
        config,
        hasLetters ? required : ["suffix", ...required],
      );
    },
    examples: [
      {
        description: "An address that ends with pump",
        fields: {
          suffix: "pump",
          variableToSaveAddress: "VANITY_ADDRESS",
          variableToSavePrivateKey: "VANITY_PRIVATE_KEY",
        },
      },
    ],
  });

const optionalLinkField = (path: string, what: string): FieldSpec => ({
  path,
  type: "string",
  default: "",
  description: `Optional ${what} link of the token, from the user.`,
  allowVariable: true,
});

const launchTokenPumpfun = defineCatalogEntry<ILaunchTokenPumpfunNodeConfig>({
  type: WORKFLOW_TYPE.LAUNCH_TOKEN_PUMPFUN,
  title: "Launch a new token on Pump.fun (signs with the wallet's key)",
  category: CatalogCategory.ONCHAIN,
  when: "Create a Pump.fun token over RPC, no browser, and optionally buy some of it in the same transaction.",
  notWhen:
    "Only when the user asks to launch a token and gave its name and symbol. Every run and every profile launches another token.",
  chain: CatalogChain.SOLANA,
  needsBrowser: false,
  movesFunds: true,
  agentFields: [
    {
      path: "tokenName",
      type: "string",
      description: "Name of the token, from the user.",
      allowVariable: true,
    },
    {
      path: "symbol",
      type: "string",
      description: "Ticker of the token, from the user.",
      allowVariable: true,
    },
    {
      path: "description",
      type: "string",
      default: "",
      description: "Optional text shown on Pump.fun.",
      allowVariable: true,
    },
    {
      path: "imageUrl",
      type: "string",
      description:
        "Image as an http(s) URL or an absolute file path, e.g. {{IMAGE_PATH}} from GENERATE_IMAGE.",
      allowVariable: true,
    },
    optionalLinkField("twitter", "Twitter/X"),
    optionalLinkField("telegram", "Telegram"),
    optionalLinkField("website", "website"),
    {
      path: "buyAmountSol",
      type: "string",
      default: "0",
      description:
        'SOL spent on buying the token at launch, as text; "0" buys nothing. Only an amount the user gave.',
      allowVariable: true,
    },
    {
      path: "vanityAddressPrivateKey",
      type: "string",
      sensitive: true,
      description:
        "Optional: use a generated address for the token, only as a variable, e.g. {{VANITY_PRIVATE_KEY}} from GENERATE_VANITY_ADDRESS.",
      allowVariable: true,
    },
    {
      path: "enableCashback",
      type: "boolean",
      default: false,
      description: "Turn on Pump.fun's trader cashback for this token.",
      allowVariable: false,
    },
    nodeEndpointGroupField(),
    outputVariableField(
      "TX_HASH_LAUNCH_TOKEN_PUMPFUN",
      "the transaction hash",
      "variableTxHash",
    ),
    outputVariableField(
      "TOKEN_ADDRESS_PUMPFUN",
      "the address of the new token",
      "variableTokenAddress",
    ),
  ],
  fixedDefaults: {
    ...FIXED_ACTIONS,
    privateKey: PRIVATE_KEY_VARIABLE,
    unitLimit: "300000",
    unitPrice: "100000",
  },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variableTxHash",
    type: "string",
    description: "Transaction hash",
  },
  extraOutputs: [
    {
      field: "variableTokenAddress",
      description: "Address of the new token",
    },
  ],
  required: [
    "tokenName",
    "symbol",
    "imageUrl",
    "nodeEndpointGroupId",
    "variableTxHash",
    "variableTokenAddress",
  ],
  examples: [
    {
      description: "Launch a token and buy 0.1 SOL of it",
      fields: {
        tokenName: "Smiling Cat",
        symbol: "SCAT",
        imageUrl: "{{IMAGE_PATH}}",
        buyAmountSol: "0.1",
        nodeEndpointGroupId: 7,
        variableTxHash: "LAUNCH_TX_HASH",
        variableTokenAddress: "NEW_TOKEN_ADDRESS",
      },
    },
  ],
});

const claimCreatorFeePumpfun =
  defineCatalogEntry<IClaimCreatorFeePumpfunNodeConfig>({
    type: WORKFLOW_TYPE.CLAIM_CREATOR_FEE_PUMPFUN,
    title: "Claim Pump.fun creator fees (signs with the wallet's key)",
    category: CatalogCategory.ONCHAIN,
    when: "Collect the SOL creator fees that a wallet earned from the Pump.fun tokens it created.",
    notWhen:
      "It can not pick one token: the fees of all tokens of the wallet are claimed together.",
    chain: CatalogChain.SOLANA,
    needsBrowser: false,
    movesFunds: true,
    agentFields: [
      {
        path: "minClaimAmountSol",
        type: "string",
        default: "0.001",
        description: "Claim only when at least this much SOL is waiting.",
        allowVariable: true,
      },
      nodeEndpointGroupField(),
      outputVariableField(
        "TX_HASH_CLAIM_CREATOR_FEE",
        "the transaction hash",
        "variableTxHash",
      ),
      outputVariableField(
        "CLAIMED_CREATOR_FEE_SOL",
        "the claimed SOL",
        "variableAmount",
      ),
    ],
    fixedDefaults: {
      ...FIXED_ACTIONS,
      privateKey: PRIVATE_KEY_VARIABLE,
      unitLimit: "200000",
      unitPrice: "100000",
    },
    commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
    version: "v1.1",
    outputVariable: {
      field: "variableTxHash",
      type: "string",
      description: "Transaction hash, empty when nothing was claimed",
    },
    extraOutputs: [
      {
        field: "variableAmount",
        description: "Claimed SOL",
      },
    ],
    required: ["nodeEndpointGroupId", "variableTxHash", "variableAmount"],
    examples: [
      {
        description: "Claim the creator fees when 0.05 SOL or more is waiting",
        fields: {
          minClaimAmountSol: "0.05",
          nodeEndpointGroupId: 7,
          variableTxHash: "CLAIM_TX_HASH",
          variableAmount: "CLAIMED_SOL",
        },
      },
    ],
  });

export const TOKEN_ENTRIES: CatalogEntry[] = [
  checkTokenPrice,
  checkMarketcap,
  selectToken,
  selectChain,
  convertTokenAmount,
  approveRevokeToken,
  executeTransaction,
  snipeContract,
  getPriorityFee,
  generateVanityAddress,
  launchTokenPumpfun,
  claimCreatorFeePumpfun,
];
