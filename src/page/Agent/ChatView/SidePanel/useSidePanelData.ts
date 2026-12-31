import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { WALLET_BALANCE_STATUS } from "@/electron/constant";
import { getAgentContext } from "@/redux/agent";
import { useGetListAgentTrade, useGetWalletBalance } from "@/hook";
import { ISidePanelData } from "./type";

const MAX_TRADE = 8;

export const useSidePanelData = (encryptKey: string): ISidePanelData => {
  const agentContext = useSelector((state: RootState) =>
    getAgentContext(state?.Agent),
  );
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
    balance:
      balance?.walletCount && balance.status === WALLET_BALANCE_STATUS.OK
        ? balance
        : null,
    onReloadBalance: onReload,
    onLoadAllBalance: onLoadAll,
  };
};
