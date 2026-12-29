import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { defaultAgentContext } from "@/redux/agent";
import { useGetListAgentTrade } from "@/hook";
import { ISidePanelData } from "./type";

const MAX_TRADE = 8;

export const useSidePanelData = (): ISidePanelData => {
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

  return { walletKey, listTrade, balance: null };
};
