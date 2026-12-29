import { useCallback, useEffect, useState } from "react";
import { message } from "antd";
import { MESSAGE } from "@/electron/constant";
import { actSaveGetListWalletActivity } from "@/redux/walletActivity";
import type {
  IpcGetListAgentTradePayload,
  IpcGetListWalletActivityPayload,
} from "@/electron/ipcTypes";
import type { IWalletActivity } from "@/electron/type";
import { useIpcAction } from "./useIpcAction";

const useGetListWalletActivity = () => {
  const { execute: getListWalletActivity, loading } =
    useIpcAction<IpcGetListWalletActivityPayload>(
      MESSAGE.GET_LIST_WALLET_ACTIVITY,
      MESSAGE.GET_LIST_WALLET_ACTIVITY_RES,
      {
        onSuccess: (payload, dispatch) =>
          dispatch(actSaveGetListWalletActivity(payload?.data)),
        onError: (error) => message.error(error),
      },
    );
  return { loading, getListWalletActivity };
};

type IAgentTradeOption = {
  campaignId: number | null;
  isAllWallet: boolean;
  listCampaignProfileId: number[];
  limit: number;
};

type IAgentTradeResult = {
  listTrade: IWalletActivity[];
  walletKey: string; // tells which wallets the trades belong to
};

const EMPTY_RESULT: IAgentTradeResult = { listTrade: [], walletKey: "" };

// the newest trades of the chosen wallets, loaded again after each new trade
const useGetListAgentTrade = (option: IAgentTradeOption) => {
  const { campaignId, isAllWallet, listCampaignProfileId, limit } = option;
  const [result, setResult] = useState<IAgentTradeResult>(EMPTY_RESULT);
  const listProfileIdText = JSON.stringify(listCampaignProfileId);
  const walletKey = `${campaignId}-${isAllWallet}-${listProfileIdText}`;

  const { execute } = useIpcAction<IpcGetListAgentTradePayload>(
    MESSAGE.GET_LIST_AGENT_TRADE,
    MESSAGE.GET_LIST_AGENT_TRADE_RES,
    {
      onSuccess: (payload: any) =>
        setResult({
          listTrade: payload?.data || [],
          walletKey: payload?.walletKey || "",
        }),
      onError: (error) => message.error(error),
    },
  );

  const getListAgentTrade = useCallback(() => {
    if (!campaignId) {
      return;
    }
    execute({
      campaignId,
      isAllWallet,
      listCampaignProfileId: JSON.parse(listProfileIdText),
      limit,
      walletKey,
    });
  }, [campaignId, isAllWallet, listProfileIdText, limit, walletKey, execute]);

  useEffect(() => {
    getListAgentTrade();
    const unsubscribe = window?.electron?.on(
      MESSAGE.AGENT_TRADE_CREATED,
      getListAgentTrade,
    );
    return () => {
      unsubscribe?.();
    };
  }, [getListAgentTrade]);

  return campaignId ? result : EMPTY_RESULT;
};

export { useGetListWalletActivity, useGetListAgentTrade };
