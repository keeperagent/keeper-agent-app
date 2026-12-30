import { WALLET_BALANCE_STATUS } from "@/electron/constant";
import { IWalletBalance } from "@/electron/type";
import { useTranslation } from "@/hook";

type IProps = {
  balance: IWalletBalance;
  onLoadAll: () => void;
};

const formatCount = (count: number): string => count.toLocaleString("en-US");

// example: "50 wallets", "Loading 180 of 300 wallets…", "298 of 300 wallets · 2 failed", "First 50 of 280 wallets · Load all"
const WalletCount = (props: IProps) => {
  const { balance, onLoadAll } = props;
  const {
    status,
    walletCount,
    shownWalletCount,
    loadedWalletCount,
    isLoading,
  } = balance;
  const { translate } = useTranslation();

  if (status === WALLET_BALANCE_STATUS.LOCKED) {
    return (
      <div className="wallet-count">{translate("agent.balanceLocked")}</div>
    );
  }
  if (status === WALLET_BALANCE_STATUS.NO_NODE) {
    return (
      <div className="wallet-count">{translate("agent.balanceNoNode")}</div>
    );
  }

  const isPartial = shownWalletCount < walletCount;
  const walletText = translate(
    walletCount === 1 ? "agent.balanceWallet" : "agent.balanceWallets",
  );
  const ofText = translate("agent.balanceOf");

  if (isLoading) {
    return (
      <div className="wallet-count">
        <span>
          {translate("agent.balanceLoading")} {formatCount(loadedWalletCount)}{" "}
          {ofText} {formatCount(shownWalletCount)} {walletText}…
        </span>
      </div>
    );
  }

  const failedCount = shownWalletCount - loadedWalletCount;
  let label = `${formatCount(walletCount)} ${walletText}`;
  if (failedCount > 0) {
    label = isPartial
      ? `${formatCount(shownWalletCount)} ${walletText}`
      : `${formatCount(loadedWalletCount)} ${ofText} ${formatCount(shownWalletCount)} ${walletText}`;
  } else if (isPartial) {
    label = `${translate("agent.balanceFirst")} ${formatCount(shownWalletCount)} ${ofText} ${formatCount(walletCount)} ${walletText}`;
  }

  return (
    <div className="wallet-count">
      <span>
        {label}
        {failedCount > 0 && (
          <span className="failed-count">
            {formatCount(failedCount)} {translate("agent.balanceFailed")}
          </span>
        )}
      </span>

      {isPartial && (
        <button type="button" className="view-all" onClick={onLoadAll}>
          {translate("agent.balanceLoadAll")}
        </button>
      )}
    </div>
  );
};

export default WalletCount;
