// Wallet popup classifier. The model never sees popup text, only {wallet, kind, summary}.
import { WORKFLOW_TYPE } from "@/electron/constant";
import { WalletName } from "../catalog/types";

export enum PopupKind {
  CONNECT = "CONNECT",
  NETWORK = "NETWORK",
  APPROVE = "APPROVE",
  CONFIRM = "CONFIRM",
  SIGN = "SIGN",
  UNLOCK = "UNLOCK",
  UNKNOWN = "UNKNOWN",
}

export type PopupFacts = {
  buttons: string[];
  headings: string[];
};

type PopupRule = {
  kind: PopupKind;
  // every listed button must be visible (case-insensitive, trimmed)
  buttons: string[];
  // tested against headings and button texts together
  heading?: RegExp;
  acceptButton?: string;
};

type WalletRules = {
  label: string;
  rules: PopupRule[];
  nodeTypes: Partial<Record<PopupKind, string>>;
};

export const WALLET_POPUP_RULES: Record<WalletName, WalletRules> = {
  [WalletName.METAMASK]: {
    label: "MetaMask",
    // first match wins: specific rules before generic ones
    rules: [
      { kind: PopupKind.UNLOCK, buttons: ["Unlock"], heading: /welcome back/i },
      {
        kind: PopupKind.APPROVE,
        buttons: ["Reject", "Approve"],
        heading: /spending cap|allowance|approve/i,
      },
      {
        kind: PopupKind.APPROVE,
        buttons: ["Cancel", "Confirm"],
        heading: /spending cap|allowance/i,
      },
      { kind: PopupKind.SIGN, buttons: ["Cancel", "Sign"] },
      { kind: PopupKind.SIGN, buttons: ["Reject", "Sign"] },
      {
        kind: PopupKind.NETWORK,
        buttons: ["Cancel", "Approve"],
        heading: /add .*network|allow this site to add/i,
        acceptButton: "Approve",
      },
      {
        kind: PopupKind.NETWORK,
        buttons: ["Cancel", "Switch network"],
        acceptButton: "Switch network",
      },
      {
        kind: PopupKind.CONNECT,
        buttons: ["Cancel", "Connect"],
        acceptButton: "Connect",
      },
      {
        kind: PopupKind.CONNECT,
        buttons: ["Cancel", "Next"],
        heading: /connect/i,
        acceptButton: "Next",
      },
      { kind: PopupKind.CONFIRM, buttons: ["Reject", "Confirm"] },
      { kind: PopupKind.CONFIRM, buttons: ["Cancel", "Confirm"] },
    ],
    nodeTypes: {
      [PopupKind.CONNECT]: WORKFLOW_TYPE.CONNECT_METAMASK_WALLET,
      [PopupKind.APPROVE]: WORKFLOW_TYPE.APPROVE_METAMASK_WALLET,
      [PopupKind.CONFIRM]: WORKFLOW_TYPE.CONFIRM_METAMASK_WALLET,
      [PopupKind.SIGN]: WORKFLOW_TYPE.CONFIRM_METAMASK_WALLET,
      [PopupKind.UNLOCK]: WORKFLOW_TYPE.UNLOCK_METAMASK_WALLET,
    },
  },
  [WalletName.RABBY]: {
    label: "Rabby",
    rules: [
      { kind: PopupKind.UNLOCK, buttons: ["Unlock"] },
      {
        kind: PopupKind.NETWORK,
        buttons: ["Cancel", "Add"],
        heading: /add .*(network|chain)/i,
        acceptButton: "Add",
      },
      {
        kind: PopupKind.NETWORK,
        buttons: ["Cancel", "Change"],
        heading: /switch|chain/i,
        acceptButton: "Change",
      },
      {
        kind: PopupKind.CONNECT,
        buttons: ["Cancel", "Connect"],
        acceptButton: "Connect",
      },
      {
        kind: PopupKind.SIGN,
        buttons: ["Cancel", "Sign"],
        heading: /signature|sign text|sign typed/i,
      },
      {
        kind: PopupKind.APPROVE,
        buttons: ["Cancel", "Sign"],
        heading: /approv|allowance/i,
      },
      { kind: PopupKind.CONFIRM, buttons: ["Cancel", "Sign"] },
    ],
    nodeTypes: {
      [PopupKind.CONNECT]: WORKFLOW_TYPE.CONNECT_RABBY_WALLET,
      [PopupKind.NETWORK]: WORKFLOW_TYPE.ADD_NETWORK_RABBY_WALLET,
      [PopupKind.APPROVE]: WORKFLOW_TYPE.SIGN_RABBY_WALLET,
      [PopupKind.CONFIRM]: WORKFLOW_TYPE.SIGN_RABBY_WALLET,
      [PopupKind.SIGN]: WORKFLOW_TYPE.SIGN_RABBY_WALLET,
      [PopupKind.UNLOCK]: WORKFLOW_TYPE.UNLOCK_RABBY_WALLET,
    },
  },
  [WalletName.PHANTOM]: {
    label: "Phantom",
    rules: [
      { kind: PopupKind.UNLOCK, buttons: ["Unlock"] },
      {
        kind: PopupKind.CONNECT,
        buttons: ["Cancel", "Connect"],
        acceptButton: "Connect",
      },
      { kind: PopupKind.SIGN, buttons: ["Cancel", "Sign"] },
      { kind: PopupKind.CONFIRM, buttons: ["Cancel", "Confirm"] },
      { kind: PopupKind.CONFIRM, buttons: ["Reject", "Approve"] },
    ],
    nodeTypes: {
      [PopupKind.CONNECT]: WORKFLOW_TYPE.CONNECT_PHANTOM_WALLET,
      [PopupKind.CONFIRM]: WORKFLOW_TYPE.CLICK_CONFIRM_PHANTOM_WALLET,
      [PopupKind.SIGN]: WORKFLOW_TYPE.CLICK_CONFIRM_PHANTOM_WALLET,
      [PopupKind.UNLOCK]: WORKFLOW_TYPE.UNLOCK_PHANTOM_WALLET,
    },
  },
  [WalletName.MARTIAN]: {
    label: "Martian",
    rules: [
      { kind: PopupKind.UNLOCK, buttons: ["Unlock"] },
      {
        kind: PopupKind.NETWORK,
        buttons: ["Cancel", "Switch"],
        acceptButton: "Switch",
      },
      {
        kind: PopupKind.CONNECT,
        buttons: ["Cancel", "Approve"],
        heading: /connect/i,
        acceptButton: "Approve",
      },
      { kind: PopupKind.CONFIRM, buttons: ["Cancel", "Approve"] },
    ],
    nodeTypes: {
      [PopupKind.NETWORK]: WORKFLOW_TYPE.SWITCH_MARTIAN_WALLET,
      [PopupKind.CONFIRM]: WORKFLOW_TYPE.APPROVE_MARTIAN_WALLET,
      [PopupKind.UNLOCK]: WORKFLOW_TYPE.UNLOCK_MARTIAN_WALLET,
    },
  },
};

// accepted while recording: no money moves. Every other popup is rejected
const ACCEPTED_KINDS = [PopupKind.CONNECT, PopupKind.NETWORK];

const SUMMARY: Record<PopupKind, string> = {
  [PopupKind.CONNECT]: "asks to connect the wallet to the site",
  [PopupKind.NETWORK]: "asks to add or switch the network",
  [PopupKind.APPROVE]: "asks to approve a token allowance",
  [PopupKind.CONFIRM]: "asks to confirm a transaction",
  [PopupKind.SIGN]: "asks to sign a message",
  [PopupKind.UNLOCK]: "is locked and asks for its password",
  [PopupKind.UNKNOWN]: "shows a screen the rules do not know",
};

export type PopupClassification = {
  wallet: WalletName;
  kind: PopupKind;
  shouldAccept: boolean;
  // built from the kind only: no addresses, amounts or page text
  summary: string;
  acceptButton?: string;
  nodeType?: string;
};

const normalize = (text: string) =>
  text.replace(/\s+/g, " ").trim().toLowerCase();

export const classifyWalletPopup = (
  wallet: WalletName,
  facts: PopupFacts,
): PopupClassification => {
  const walletRules = WALLET_POPUP_RULES[wallet];
  const visibleButtons = new Set(facts.buttons.map(normalize));
  const headingText = [...facts.headings, ...facts.buttons].join(" \n ");
  const matched = walletRules.rules.find(
    (rule) =>
      rule.buttons.every((button) => visibleButtons.has(normalize(button))) &&
      (!rule.heading || rule.heading.test(headingText)),
  );
  const kind = matched?.kind || PopupKind.UNKNOWN;
  const shouldAccept = ACCEPTED_KINDS.includes(kind);

  return {
    wallet,
    kind,
    shouldAccept,
    summary: `${walletRules.label} ${SUMMARY[kind]}`,
    acceptButton: shouldAccept ? matched?.acceptButton : undefined,
    nodeType: walletRules.nodeTypes[kind],
  };
};

// the reject button for a popup that is never signed while recording
export const REJECT_BUTTONS = ["Reject", "Cancel", "Deny", "Close"];
