import {
  IMPORT_WALLET_TYPE,
  METAMASK_GAS_MODE,
  RABBY_ADD_NETWORK_TYPE,
  RABBY_GAS_MODE,
  WALLET_VARIABLE,
  WORKFLOW_TYPE,
} from "@/electron/constant";
import {
  NODE_ACTION,
  DEFAULT_EXTENSION_TIMEOUT,
} from "@/electron/simulator/constant";
import type {
  IApproveMartianWalletNodeConfig,
  IApproveMetamaskNodeConfig,
  ICancelMetamaskNodeConfig,
  ICancelRabbyWalletNodeConfig,
  IClickConfirmPhantomWalletNodeConfig,
  IConfirmMetamaskNodeConfig,
  IConnectMetamaskNodeConfig,
  IConnectPhantomWalletNodeConfig,
  IConnectRabbyWalletNodeConfig,
  IImportMartianWalletNodeConfig,
  IImportMetamaskNodeConfig,
  IImportPhantomWalletNodeConfig,
  IImportRabbyWalletNodeConfig,
  IRabbyAddNetworkNodeConfig,
  ISignRabbyWalletNodeConfig,
  ISwitchMartianWalletNodeConfig,
  IUnlockMartianWalletNodeConfig,
  IUnlockMetamaskNodeConfig,
  IUnlockPhantomWalletNodeConfig,
  IUnlockRabbyWalletNodeConfig,
} from "@/electron/type";
import { defineCatalogEntry, checkRequiredFields } from "../defineEntry";
import {
  CatalogCategory,
  CatalogChain,
  WalletName,
  type CatalogAdapterContext,
  type CatalogAdapterResult,
  type CatalogEntry,
} from "../types";
import {
  DEFAULT_ACTIONS,
  PRIVATE_KEY_VARIABLE,
  commonDefaults,
} from "./common";

const WALLET_COMMON_DEFAULTS = commonDefaults(DEFAULT_EXTENSION_TIMEOUT);

const RERUN_ON_ERROR = {
  onSuccess: NODE_ACTION.CONTINUE_RUN,
  onError: NODE_ACTION.RERUN_THREAD,
};

const SEED_PHRASE_VARIABLE = `{{${WALLET_VARIABLE.WALLET_PHRASE}}}`;

// The agent never writes the wallet password, code sets a random one
const passwordAdapter = async (
  _fields: Record<string, unknown>,
  context: CatalogAdapterContext,
): Promise<CatalogAdapterResult> => {
  const generatedPassword = context.generatedWalletPassword;
  if (generatedPassword) {
    return {
      config: { password: generatedPassword },
      needsInput: [],
      keepExisting: ["password"],
    };
  }
  return { config: { password: "" }, needsInput: ["password"] };
};

const isPasswordComplete = (config: Record<string, unknown>) =>
  checkRequiredFields(config, ["password"]);

type WalletInfo = {
  extension: WalletName;
  chain: CatalogChain;
  label: string;
};

const METAMASK: WalletInfo = {
  extension: WalletName.METAMASK,
  chain: CatalogChain.EVM,
  label: "MetaMask",
};
const RABBY: WalletInfo = {
  extension: WalletName.RABBY,
  chain: CatalogChain.EVM,
  label: "Rabby",
};
const PHANTOM: WalletInfo = {
  extension: WalletName.PHANTOM,
  chain: CatalogChain.SOLANA,
  label: "Phantom",
};
const MARTIAN: WalletInfo = {
  extension: WalletName.MARTIAN,
  chain: CatalogChain.APTOS,
  label: "Martian",
};

const walletBase = (wallet: WalletInfo) => ({
  category: CatalogCategory.WALLET,
  chain: wallet.chain,
  needsBrowser: true,
  needsWalletExtension: wallet.extension,
  commonDefaults: WALLET_COMMON_DEFAULTS,
  version: "v1.1",
});

const importNotWhen = (wallet: WalletInfo) =>
  `Not for direct on-chain nodes (swaps, transfers, balances, contract calls): they sign with {{WALLET_PRIVATE_KEY}} over RPC and need no ${wallet.label} extension, so a workflow with only those has no import node. Do not add UNLOCK_${wallet.extension}_WALLET next to it: this node already unlocks ${wallet.label} when the profile has it from an earlier run.`;

const unlockWhen = (wallet: WalletInfo) =>
  `Only when the user asks for an unlock-only ${wallet.label} step; otherwise use the import node, which also unlocks.`;

const UNLOCK_NOT_WHEN =
  "Not as the wallet's first step in a new workflow: the import node imports or unlocks as needed. The password is set by code (a random one), never by the agent.";

const importMetamask = defineCatalogEntry<IImportMetamaskNodeConfig>({
  ...walletBase(METAMASK),
  type: WORKFLOW_TYPE.IMPORT_METAMASK_WALLET,
  title: "Import or unlock the profile's wallet in MetaMask",
  when: "First step of a workflow whose website steps use MetaMask (connect and its popups): imports from the seed phrase ({{WALLET_PHRASE}}) on a new profile, unlocks when the saved profile already has it.",
  notWhen: importNotWhen(METAMASK),
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS, seedPhrase: SEED_PHRASE_VARIABLE },
  required: [],
  adapter: passwordAdapter,
  isConfigComplete: isPasswordComplete,
  examples: [{ description: "Import the wallet", fields: {} }],
});

const unlockMetamask = defineCatalogEntry<IUnlockMetamaskNodeConfig>({
  ...walletBase(METAMASK),
  type: WORKFLOW_TYPE.UNLOCK_METAMASK_WALLET,
  title: "Unlock MetaMask with its password",
  when: unlockWhen(METAMASK),
  notWhen: UNLOCK_NOT_WHEN,
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...RERUN_ON_ERROR },
  required: [],
  adapter: passwordAdapter,
  isConfigComplete: isPasswordComplete,
  examples: [{ description: "Unlock MetaMask", fields: {} }],
});

const connectMetamask = defineCatalogEntry<IConnectMetamaskNodeConfig>({
  ...walletBase(METAMASK),
  type: WORKFLOW_TYPE.CONNECT_METAMASK_WALLET,
  title: "Approve the dApp's connect request in MetaMask",
  when: "Right after clicking the dApp's Connect / MetaMask button, accept the MetaMask popup.",
  notWhen:
    "Only when the popup will open: if the site may already be connected, check first with CHECK_ELEMENT_EXIST.",
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  required: [],
  examples: [{ description: "Connect MetaMask", fields: {} }],
});

const approveMetamask = defineCatalogEntry<IApproveMetamaskNodeConfig>({
  ...walletBase(METAMASK),
  type: WORKFLOW_TYPE.APPROVE_METAMASK_WALLET,
  title: "Click Approve in the MetaMask popup",
  when: "Accept a MetaMask popup whose button is Approve (token spending approval, add/switch network).",
  notWhen:
    "Not for sending a transaction (use CONFIRM_METAMASK_WALLET). A token approval lets the dApp spend that token.",
  movesFunds: true,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  required: [],
  examples: [{ description: "Approve the token", fields: {} }],
});

const confirmMetamask = defineCatalogEntry<IConfirmMetamaskNodeConfig>({
  ...walletBase(METAMASK),
  type: WORKFLOW_TYPE.CONFIRM_METAMASK_WALLET,
  title: "Click Confirm in the MetaMask popup (sends the transaction)",
  when: "Confirm the transaction or signature MetaMask shows after a dApp action (swap, mint, claim).",
  notWhen:
    "Not for connect or approval popups. Confirming a transaction spends funds and gas.",
  movesFunds: true,
  agentFields: [],
  // Gas fields are what the form saves by default; the runner does not read them.
  fixedDefaults: {
    ...DEFAULT_ACTIONS,
    gasOption: METAMASK_GAS_MODE.MARKET,
    maxBaseFee: 0,
    priorityFee: 0,
  },
  required: [],
  examples: [{ description: "Confirm the swap", fields: {} }],
});

const cancelMetamask = defineCatalogEntry<ICancelMetamaskNodeConfig>({
  ...walletBase(METAMASK),
  type: WORKFLOW_TYPE.CANCEL_METAMASK_WALLET,
  title: "Click Cancel in the MetaMask popup",
  when: "Reject a MetaMask popup, e.g. on an error branch so the wallet is not left waiting.",
  notWhen:
    "Fails when no MetaMask popup is open: only after an action that opens one.",
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...RERUN_ON_ERROR },
  required: [],
  examples: [{ description: "Reject the request", fields: {} }],
});

const importRabby = defineCatalogEntry<IImportRabbyWalletNodeConfig>({
  ...walletBase(RABBY),
  type: WORKFLOW_TYPE.IMPORT_RABBY_WALLET,
  title: "Import or unlock the profile's wallet in Rabby",
  when: "First step of a workflow whose website steps use Rabby (connect and its popups): imports from the seed phrase or private key on a new profile, unlocks when the saved profile already has it.",
  notWhen: importNotWhen(RABBY),
  movesFunds: false,
  agentFields: [
    {
      path: "importType",
      type: "enum",
      enum: Object.values(IMPORT_WALLET_TYPE),
      default: IMPORT_WALLET_TYPE.IMPORT_BY_SEED_PHRASE,
      description:
        "Import from {{WALLET_PHRASE}} or from {{WALLET_PRIVATE_KEY}}; seed phrase unless the user's wallets only have private keys.",
      allowVariable: false,
    },
  ],
  fixedDefaults: {
    ...RERUN_ON_ERROR,
    seedPhrase: SEED_PHRASE_VARIABLE,
    privateKey: PRIVATE_KEY_VARIABLE,
  },
  required: ["importType"],
  adapter: passwordAdapter,
  isConfigComplete: (config) =>
    checkRequiredFields(config, ["importType", "password"]),
  examples: [
    {
      description: "Import from the seed phrase",
      fields: { importType: "IMPORT_BY_SEED_PHRASE" },
    },
  ],
});

const unlockRabby = defineCatalogEntry<IUnlockRabbyWalletNodeConfig>({
  ...walletBase(RABBY),
  type: WORKFLOW_TYPE.UNLOCK_RABBY_WALLET,
  title: "Unlock Rabby with its password",
  when: unlockWhen(RABBY),
  notWhen: UNLOCK_NOT_WHEN,
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  required: [],
  adapter: passwordAdapter,
  isConfigComplete: isPasswordComplete,
  examples: [{ description: "Unlock Rabby", fields: {} }],
});

const connectRabby = defineCatalogEntry<IConnectRabbyWalletNodeConfig>({
  ...walletBase(RABBY),
  type: WORKFLOW_TYPE.CONNECT_RABBY_WALLET,
  title: "Approve the dApp's connect request in Rabby",
  when: "Right after clicking the dApp's Connect / Rabby button, accept the Rabby popup.",
  notWhen:
    "Only when the popup will open: if the site may already be connected, check first with CHECK_ELEMENT_EXIST.",
  movesFunds: false,
  agentFields: [],
  // "Ignore all" skips Rabby's security warnings: only a user may turn it on.
  fixedDefaults: { ...DEFAULT_ACTIONS, ignoreWarning: false },
  required: [],
  examples: [{ description: "Connect Rabby", fields: {} }],
});

const signRabby = defineCatalogEntry<ISignRabbyWalletNodeConfig>({
  ...walletBase(RABBY),
  type: WORKFLOW_TYPE.SIGN_RABBY_WALLET,
  title: "Sign and confirm in the Rabby popup (sends the transaction)",
  when: "Sign the transaction, approval or message Rabby shows after a dApp action (swap, mint, claim).",
  notWhen:
    "Not for the connect popup (use CONNECT_RABBY_WALLET). Signing a transaction spends funds and gas.",
  movesFunds: true,
  agentFields: [],
  // Normal gas, no custom limits, security warnings not ignored.
  fixedDefaults: {
    ...DEFAULT_ACTIONS,
    ignoreWarning: false,
    gasOption: RABBY_GAS_MODE.NORMAL,
    gasPrice: 0,
  },
  required: [],
  examples: [{ description: "Sign the swap", fields: {} }],
});

const cancelRabby = defineCatalogEntry<ICancelRabbyWalletNodeConfig>({
  ...walletBase(RABBY),
  type: WORKFLOW_TYPE.CANCEL_RABBY_WALLET,
  title: "Click Cancel in the Rabby popup",
  when: "Reject a Rabby popup, e.g. on an error branch so the wallet is not left waiting.",
  notWhen: "Only after an action that opens a Rabby popup.",
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  required: [],
  examples: [{ description: "Reject the request", fields: {} }],
});

const addNetworkRabby = defineCatalogEntry<IRabbyAddNetworkNodeConfig>({
  ...walletBase(RABBY),
  type: WORKFLOW_TYPE.ADD_NETWORK_RABBY_WALLET,
  title: "Add a custom network to Rabby from Chainlist",
  when: "Add a chain Rabby does not support by default (new L2s, testnets) before using it.",
  notWhen:
    "Not for chains Rabby already supports (Ethereum, Arbitrum, Base, ...): they need no setup.",
  movesFunds: false,
  agentFields: [
    {
      path: "chainId",
      type: "string",
      description:
        'Numeric chain id as text, e.g. "10143"; Rabby searches Chainlist for it.',
      allowVariable: false,
    },
  ],
  // Manual mode (RPC URL, symbol, explorer) is left to the editor.
  fixedDefaults: {
    ...DEFAULT_ACTIONS,
    mode: RABBY_ADD_NETWORK_TYPE.FROM_CHAINLIST,
  },
  required: ["chainId"],
  examples: [
    { description: "Add Monad testnet", fields: { chainId: "10143" } },
  ],
});

const importPhantom = defineCatalogEntry<IImportPhantomWalletNodeConfig>({
  ...walletBase(PHANTOM),
  type: WORKFLOW_TYPE.IMPORT_PHANTOM_WALLET,
  title: "Import or unlock the profile's wallet in Phantom",
  when: "First step of a workflow whose website steps use Phantom (connect and its popups): imports from the seed phrase ({{WALLET_PHRASE}}) on a new profile, unlocks when the saved profile already has it.",
  notWhen: importNotWhen(PHANTOM),
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...RERUN_ON_ERROR, seedPhrase: SEED_PHRASE_VARIABLE },
  required: [],
  adapter: passwordAdapter,
  isConfigComplete: isPasswordComplete,
  examples: [{ description: "Import the wallet", fields: {} }],
});

const unlockPhantom = defineCatalogEntry<IUnlockPhantomWalletNodeConfig>({
  ...walletBase(PHANTOM),
  type: WORKFLOW_TYPE.UNLOCK_PHANTOM_WALLET,
  title: "Unlock Phantom with its password",
  when: unlockWhen(PHANTOM),
  notWhen: UNLOCK_NOT_WHEN,
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  required: [],
  adapter: passwordAdapter,
  isConfigComplete: isPasswordComplete,
  examples: [{ description: "Unlock Phantom", fields: {} }],
});

const connectPhantom = defineCatalogEntry<IConnectPhantomWalletNodeConfig>({
  ...walletBase(PHANTOM),
  type: WORKFLOW_TYPE.CONNECT_PHANTOM_WALLET,
  title: "Approve the dApp's connect request in Phantom",
  when: "Right after clicking the dApp's Connect / Phantom button, accept the Phantom popup.",
  notWhen:
    "Only when the popup will open: if the site may already be connected, check first with CHECK_ELEMENT_EXIST.",
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  required: [],
  examples: [{ description: "Connect Phantom", fields: {} }],
});

const confirmPhantom = defineCatalogEntry<IClickConfirmPhantomWalletNodeConfig>(
  {
    ...walletBase(PHANTOM),
    type: WORKFLOW_TYPE.CLICK_CONFIRM_PHANTOM_WALLET,
    title: "Click Confirm in the Phantom popup (sends the transaction)",
    when: "Confirm the transaction or signature Phantom shows after a dApp action.",
    notWhen:
      "Not for the connect popup (use CONNECT_PHANTOM_WALLET). Confirming a transaction spends funds and fees.",
    movesFunds: true,
    agentFields: [],
    fixedDefaults: { ...DEFAULT_ACTIONS },
    required: [],
    examples: [{ description: "Confirm the swap", fields: {} }],
  },
);

const importMartian = defineCatalogEntry<IImportMartianWalletNodeConfig>({
  ...walletBase(MARTIAN),
  type: WORKFLOW_TYPE.IMPORT_MARTIAN_WALLET,
  title: "Import or unlock the profile's wallet in Martian",
  when: "First step of a workflow whose website steps use Martian (connect and its popups): imports from the seed phrase ({{WALLET_PHRASE}}) on a new profile, unlocks when the saved profile already has it.",
  notWhen: importNotWhen(MARTIAN),
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...RERUN_ON_ERROR, seedPhrase: SEED_PHRASE_VARIABLE },
  required: [],
  adapter: passwordAdapter,
  isConfigComplete: isPasswordComplete,
  examples: [{ description: "Import the wallet", fields: {} }],
});

const unlockMartian = defineCatalogEntry<IUnlockMartianWalletNodeConfig>({
  ...walletBase(MARTIAN),
  type: WORKFLOW_TYPE.UNLOCK_MARTIAN_WALLET,
  title: "Unlock Martian with its password",
  when: unlockWhen(MARTIAN),
  notWhen: UNLOCK_NOT_WHEN,
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  required: [],
  adapter: passwordAdapter,
  isConfigComplete: isPasswordComplete,
  examples: [{ description: "Unlock Martian", fields: {} }],
});

const approveMartian = defineCatalogEntry<IApproveMartianWalletNodeConfig>({
  ...walletBase(MARTIAN),
  type: WORKFLOW_TYPE.APPROVE_MARTIAN_WALLET,
  title: "Click APPROVE in the Martian popup (connect or transaction)",
  when: "Accept the Martian popup after a dApp action: connect requests and transactions both use APPROVE.",
  notWhen:
    "Approving a transaction spends funds and gas; for a network switch popup use SWITCH_MARTIAN_WALLET.",
  movesFunds: true,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  required: [],
  examples: [{ description: "Approve in Martian", fields: {} }],
});

const switchMartian = defineCatalogEntry<ISwitchMartianWalletNodeConfig>({
  ...walletBase(MARTIAN),
  type: WORKFLOW_TYPE.SWITCH_MARTIAN_WALLET,
  title: "Click SWITCH in the Martian popup (network switch)",
  when: "Accept the Martian popup that asks to switch network when the dApp is on another network.",
  notWhen:
    "Only when that popup appears: check first with CHECK_ELEMENT_EXIST if it is optional.",
  movesFunds: false,
  agentFields: [],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  required: [],
  examples: [{ description: "Switch network", fields: {} }],
});

export const WALLET_ENTRIES: CatalogEntry[] = [
  importMetamask,
  unlockMetamask,
  connectMetamask,
  approveMetamask,
  confirmMetamask,
  cancelMetamask,
  importRabby,
  unlockRabby,
  connectRabby,
  signRabby,
  cancelRabby,
  addNetworkRabby,
  importPhantom,
  unlockPhantom,
  connectPhantom,
  confirmPhantom,
  importMartian,
  unlockMartian,
  approveMartian,
  switchMartian,
];
