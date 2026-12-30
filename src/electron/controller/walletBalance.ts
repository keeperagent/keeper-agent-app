import { MESSAGE } from "@/electron/constant";
import type { IpcGetWalletBalancePayload } from "@/electron/ipcTypes";
import { loadWalletBalance } from "@/electron/service/walletBalance";
import { onIpc } from "./helpers";

export const walletBalanceController = () => {
  // answers many times, the numbers grow while the wallets are loading
  onIpc<IpcGetWalletBalancePayload>(
    MESSAGE.GET_WALLET_BALANCE,
    MESSAGE.GET_WALLET_BALANCE_RES,
    async (event, payload) => {
      await loadWalletBalance(payload, (balance) => {
        event.reply(MESSAGE.GET_WALLET_BALANCE_RES, {
          requestId: payload.requestId,
          data: balance,
        });
      });
    },
  );
};
