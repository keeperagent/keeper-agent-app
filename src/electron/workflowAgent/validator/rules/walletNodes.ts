// Which nodes set up a wallet, and which answer a wallet popup.
import { WORKFLOW_TYPE } from "@/electron/constant";
import { getCatalogEntry } from "../../catalog/registry";
import type { WorkflowNode } from "../../graph/schema";

const WALLET_SETUP_TYPES: WORKFLOW_TYPE[] = [
  WORKFLOW_TYPE.IMPORT_METAMASK_WALLET,
  WORKFLOW_TYPE.UNLOCK_METAMASK_WALLET,
  WORKFLOW_TYPE.IMPORT_RABBY_WALLET,
  WORKFLOW_TYPE.UNLOCK_RABBY_WALLET,
  WORKFLOW_TYPE.IMPORT_PHANTOM_WALLET,
  WORKFLOW_TYPE.UNLOCK_PHANTOM_WALLET,
  WORKFLOW_TYPE.IMPORT_MARTIAN_WALLET,
  WORKFLOW_TYPE.UNLOCK_MARTIAN_WALLET,
];

// nodes that answer a popup the dApp opened
const POPUP_TYPES: WORKFLOW_TYPE[] = [
  WORKFLOW_TYPE.CONNECT_METAMASK_WALLET,
  WORKFLOW_TYPE.APPROVE_METAMASK_WALLET,
  WORKFLOW_TYPE.CONFIRM_METAMASK_WALLET,
  WORKFLOW_TYPE.CANCEL_METAMASK_WALLET,
  WORKFLOW_TYPE.CONNECT_RABBY_WALLET,
  WORKFLOW_TYPE.SIGN_RABBY_WALLET,
  WORKFLOW_TYPE.CANCEL_RABBY_WALLET,
  WORKFLOW_TYPE.CONNECT_PHANTOM_WALLET,
  WORKFLOW_TYPE.CLICK_CONFIRM_PHANTOM_WALLET,
  WORKFLOW_TYPE.APPROVE_MARTIAN_WALLET,
  WORKFLOW_TYPE.SWITCH_MARTIAN_WALLET,
];

export const isPopupNode = (node: WorkflowNode) =>
  POPUP_TYPES.includes(node.type);
export const isWalletSetupNode = (node: WorkflowNode) =>
  WALLET_SETUP_TYPES.includes(node.type);

export const getWalletExtension = (node: WorkflowNode): string | undefined =>
  getCatalogEntry(node.type)?.needsWalletExtension;
