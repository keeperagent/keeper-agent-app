import { useCallback, useEffect, useRef, useState } from "react";
import _ from "lodash";
import { message } from "antd";
import { MESSAGE } from "@/electron/constant";
import type { IpcGetWalletBalancePayload } from "@/electron/ipcTypes";
import type { IWalletBalance } from "@/electron/type";
import { useIpcAction } from "./useIpcAction";

const WAIT_FOR_TYPING = 500; // ms

type IWalletBalanceOption = {
  chainKey: string;
  nodeEndpointGroupId: number | null;
  campaignId: number | null;
  isAllWallet: boolean;
  listCampaignProfileId: number[];
  encryptKey: string;
};

type IWalletBalanceResult = {
  balance: IWalletBalance | null;
  balanceKey: string;
};

const EMPTY_RESULT: IWalletBalanceResult = { balance: null, balanceKey: "" };

// the total balance of the chosen wallets, updated by itself after each trade
const useGetWalletBalance = (option: IWalletBalanceOption) => {
  const { chainKey, nodeEndpointGroupId, campaignId, isAllWallet } = option;
  const [result, setResult] = useState<IWalletBalanceResult>(EMPTY_RESULT);
  const [loadAllKey, setLoadAllKey] = useState("");
  const [encryptKey, setEncryptKey] = useState(option.encryptKey);
  const requestRef = useRef({ requestId: "", balanceKey: "" });

  const listProfileIdText = JSON.stringify(option.listCampaignProfileId);
  const balanceKey = `${chainKey}-${campaignId}-${isAllWallet}-${listProfileIdText}`;
  const isLoadAll = loadAllKey === balanceKey;
  const hasWallet =
    Boolean(chainKey) &&
    Boolean(campaignId) &&
    (isAllWallet || option.listCampaignProfileId.length > 0);

  const { execute } = useIpcAction<IpcGetWalletBalancePayload>(
    MESSAGE.GET_WALLET_BALANCE,
    MESSAGE.GET_WALLET_BALANCE_RES,
    {
      onSuccess: (payload: any) => {
        if (payload?.requestId !== requestRef.current.requestId) {
          return;
        }
        setResult({
          balance: payload?.data || null,
          balanceKey: requestRef.current.balanceKey,
        });
      },
      onError: (error) => message.error(error),
    },
  );

  useEffect(() => {
    const timer = setTimeout(
      () => setEncryptKey(option.encryptKey),
      WAIT_FOR_TYPING,
    );
    return () => clearTimeout(timer);
  }, [option.encryptKey]);

  const getWalletBalance = useCallback(
    (isReload: boolean) => {
      if (!hasWallet || !campaignId) {
        return;
      }
      const requestId = _.uniqueId("balance-");
      requestRef.current = { requestId, balanceKey };
      execute({
        requestId,
        chainKey,
        nodeEndpointGroupId,
        campaignId,
        isAllWallet,
        listCampaignProfileId: JSON.parse(listProfileIdText),
        encryptKey,
        isLoadAll,
        isReload,
      });
    },
    [
      hasWallet,
      campaignId,
      balanceKey,
      chainKey,
      nodeEndpointGroupId,
      isAllWallet,
      listProfileIdText,
      encryptKey,
      isLoadAll,
      execute,
    ],
  );

  useEffect(() => {
    getWalletBalance(false);
    const unsubscribe = window?.electron?.on(
      MESSAGE.WALLET_BALANCE_CHANGED,
      () => getWalletBalance(false),
    );
    return () => {
      unsubscribe?.();
    };
  }, [getWalletBalance]);

  const onReload = useCallback(() => {
    getWalletBalance(true);
  }, [getWalletBalance]);

  const onLoadAll = useCallback(() => {
    setLoadAllKey(balanceKey);
  }, [balanceKey]);

  // the numbers of other wallets or another chain are never shown
  const isSameWallet = hasWallet && result.balanceKey === balanceKey;
  return {
    balance: isSameWallet ? result.balance : null,
    balanceKey,
    onReload,
    onLoadAll,
  };
};

export { useGetWalletBalance };
