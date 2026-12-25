import { EVM_CHAIN_ID, WORKFLOW_TYPE } from "@/electron/constant";
import { getCatalogEntry } from "../../catalog/registry";
import type { WorkflowGraph, WorkflowNode } from "../../graph/schema";
import { getFieldValue, getFlowNodes, getRefsBefore } from "../graphUtils";
import {
  createError,
  type GraphRule,
  type RuleFinding,
  type ValidationContext,
} from "../types";
import { ValidationRule } from "../validationRule";

const getNodeChain = (node: WorkflowNode): unknown =>
  getCatalogEntry(node.type)?.chain || getFieldValue(node, "chainType");

// EVM chain id of a swap node, e.g. 8453 for Base
const getSwapChainId = (node: WorkflowNode): number | undefined => {
  const chainKey = getFieldValue(node, "swapInput.chainKey");
  if (chainKey) {
    return EVM_CHAIN_ID[String(chainKey)];
  }
  return Number(getFieldValue(node, "swapInput.chainId")) || undefined;
};

const usesWallet = (node: WorkflowNode): boolean => {
  const entry = getCatalogEntry(node.type);
  return Boolean(
    entry?.needsWalletExtension ||
    entry?.movesFunds ||
    node.type === WORKFLOW_TYPE.GET_WALLET_BALANCE,
  );
};

const listEndpointGroupIds = (node: WorkflowNode): number[] => {
  const options = Array.isArray(node.fields.listOption)
    ? node.fields.listOption
    : [];
  return [node.fields, ...options]
    .map(
      (holder) =>
        (holder as { nodeEndpointGroupId?: unknown })?.nodeEndpointGroupId,
    )
    .filter((groupId): groupId is number => typeof groupId === "number");
};

// a profile has one private key, and an EVM key cannot sign on Solana
const checkOneChain = (graph: WorkflowGraph): RuleFinding[] => {
  const walletNodes = getFlowNodes(graph)
    .filter(usesWallet)
    .map((node) => ({ ref: node.ref, chain: getNodeChain(node) }))
    .filter(({ chain }) => chain);

  return walletNodes.flatMap(({ ref, chain }) => {
    const refsBefore = getRefsBefore(graph, ref);
    const otherNode = walletNodes.find(
      (walletNode) =>
        refsBefore.has(walletNode.ref) && walletNode.chain !== chain,
    );
    if (!otherNode) {
      return [];
    }
    return [
      createError(
        ref,
        `${ref} uses ${chain} but ${otherNode.ref} before it uses ${otherNode.chain}`,
        "Keep one chain per workflow path, or split the work into two workflows.",
      ),
    ];
  });
};

const checkRpcGroup = (
  node: WorkflowNode,
  groupId: number,
  context: ValidationContext,
): RuleFinding[] => {
  const { ref } = node;
  const chain = getNodeChain(node);
  const swapChainId = getSwapChainId(node);
  const group = context.nodeEndpointGroups.find(({ id }) => id === groupId);
  const groupChainId = context.adapterContext?.evmChainIdByGroup?.[groupId];
  if (!group) {
    return [
      createError(
        ref,
        `${ref} uses RPC group ${groupId}, which does not exist`,
        "Pick an id from list_node_endpoint_groups, or leave the field for the user (needsInput).",
      ),
    ];
  }
  if (chain && group.chain !== chain) {
    return [
      createError(
        ref,
        `${ref} runs on ${chain} but RPC group ${groupId} is for ${group.chain}`,
        `Pick a ${chain} group from list_node_endpoint_groups.`,
      ),
    ];
  }
  if (swapChainId && groupChainId && swapChainId !== groupChainId) {
    return [
      createError(
        ref,
        `${ref} swaps on chain ${swapChainId} but RPC group ${groupId} is for chain ${groupChainId}`,
        `Pick a group with chainId ${swapChainId} from list_node_endpoint_groups, or leave the field for the user (needsInput).`,
      ),
    ];
  }
  return [];
};

export const chainRule: GraphRule = {
  id: ValidationRule.CHAIN,
  run: (graph, context) => [
    ...checkOneChain(graph),
    ...getFlowNodes(graph).flatMap((node) =>
      listEndpointGroupIds(node).flatMap((groupId) =>
        checkRpcGroup(node, groupId, context),
      ),
    ),
  ],
};
