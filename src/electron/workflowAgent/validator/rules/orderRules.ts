// Rules about what must happen before a node: a page is open, the wallet is unlocked, a click opened the wallet popup.
import _ from "lodash";
import { WORKFLOW_TYPE } from "@/electron/constant";
import { getCatalogEntry } from "../../catalog/registry";
import { CatalogCategory } from "../../catalog/types";
import type { WorkflowGraph, WorkflowNode } from "../../graph/schema";
import {
  computeGuaranteedFacts,
  getFlowNodes,
  hasGuaranteedFact,
} from "../graphUtils";
import { createError, type GraphRule } from "../types";
import { ValidationRule } from "../validationRule";
import {
  getWalletExtension,
  isPopupNode,
  isWalletSetupNode,
} from "./walletNodes";

const PAGE_OPENERS: WORKFLOW_TYPE[] = [
  WORKFLOW_TYPE.OPEN_URL,
  WORKFLOW_TYPE.NEW_TAB,
  WORKFLOW_TYPE.LOGIN_TWITTER,
  WORKFLOW_TYPE.FOLLOW_TWITTER,
  WORKFLOW_TYPE.LIKE_TWITTER,
  WORKFLOW_TYPE.RETWEET_TWITTER,
  WORKFLOW_TYPE.REPLY_TWITTER,
];

const isPageOpener = (node: WorkflowNode): boolean =>
  PAGE_OPENERS.includes(node.type);

const isBrowserNode = (node: WorkflowNode): boolean =>
  getCatalogEntry(node.type)?.category === CatalogCategory.BROWSER;

// Nodes that need something no earlier node gives them on every path
const listNodesMissingFact = (
  graph: WorkflowGraph,
  getNeededFact: (node: WorkflowNode) => string | undefined,
  getProducedFact: (node: WorkflowNode) => string | undefined,
): WorkflowNode[] => {
  const factsByRef = computeGuaranteedFacts(graph, [], (node) =>
    _.compact([getProducedFact(node)]),
  );

  return getFlowNodes(graph).filter((node) => {
    const fact = getNeededFact(node);
    return fact && !hasGuaranteedFact(factsByRef.get(node.ref), fact, node);
  });
};

export const pageRule: GraphRule = {
  id: ValidationRule.PAGE_OPEN,
  run: (graph) =>
    listNodesMissingFact(
      graph,
      (node) =>
        isBrowserNode(node) && !isPageOpener(node) ? "page" : undefined,
      (node) => (isPageOpener(node) ? "page" : undefined),
    ).map((node) =>
      createError(
        node.ref,
        `${node.ref} (${node.type}) runs before any page is opened on some path`,
        "Add an OPEN_URL node with the dApp's URL before it.",
      ),
    ),
};

export const popupOrderRule: GraphRule = {
  id: ValidationRule.POPUP_ORDER,
  run: (graph) =>
    listNodesMissingFact(
      graph,
      (node) => (isPopupNode(node) ? "click" : undefined),
      (node) => (node.type === WORKFLOW_TYPE.CLICK ? "click" : undefined),
    ).map((node) =>
      createError(
        node.ref,
        `${node.ref} (${node.type}) answers a wallet popup, but no click opens one before it`,
        "Put the CLICK on the dApp button that opens the popup (Connect, Swap, ...) right before it.",
      ),
    ),
};

export const walletReadyRule: GraphRule = {
  id: ValidationRule.WALLET_READY,
  run: (graph) =>
    listNodesMissingFact(
      graph,
      (node) => (isPopupNode(node) ? getWalletExtension(node) : undefined),
      (node) =>
        isWalletSetupNode(node) ? getWalletExtension(node) : undefined,
    ).map((node) =>
      createError(
        node.ref,
        `${node.ref} needs ${getWalletExtension(node)} unlocked, but no import/unlock runs before it on every path`,
        `Add the ${getWalletExtension(node)} import or unlock node before it.`,
      ),
    ),
};
