import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { defaultAgentContext } from "@/redux/agent";
import { useGetListAgentTrade, useGetWalletBalance } from "@/hook";
import { ISidePanelData } from "./type";

const MAX_TRADE = 8;

export const useSidePanelData = (encryptKey: string): ISidePanelData => {
  const agentContext = useSelector((state: RootState) => {
    const agentProfileId = state?.Agent?.selectedAgentProfile?.id;
    return (
      (agentProfileId && state?.Agent?.agentContextMap?.[agentProfileId]) ||
      defaultAgentContext
    );
  });
  const { listTrade, walletKey } = useGetListAgentTrade({
    campaignId: agentContext.campaignId,
    isAllWallet: agentContext.isAllWallet,
    listCampaignProfileId: agentContext.listProfileId || [],
    limit: MAX_TRADE,
  });

  const { balance, balanceKey, onReload, onLoadAll } = useGetWalletBalance({
    chainKey: agentContext.chainKey,
    nodeEndpointGroupId: agentContext.nodeEndpointGroupId,
    campaignId: agentContext.campaignId,
    isAllWallet: agentContext.isAllWallet,
    listCampaignProfileId: agentContext.listProfileId || [],
    encryptKey,
  });

  return {
    walletKey,
    listTrade,
    balanceKey,
    // no wallet of this chain is chosen
    balance: balance?.walletCount ? balance : null,
    onReloadBalance: onReload,
    onLoadAllBalance: onLoadAll,
  };
};
