import { useEffect } from "react";
import { AnimatedNumber } from "@/component";
import { useGetWalletStats, useTranslation } from "@/hook";
import DayBars from "@/component/StatCards/DayBars";
import { ChainBar, ChainSummary } from "@/component/StatCards/WalletChain";
import { Wrapper } from "@/component/StatCards/style";
import { USD_FORMAT, formatUsd } from "@/component/StatCards/util";

const REFRESH_TIME_MS = 30_000;

const WalletStats = () => {
  const { translate } = useTranslation();
  const { data, getWalletStats } = useGetWalletStats();

  useEffect(() => {
    getWalletStats();
    const timer = setInterval(() => {
      getWalletStats();
    }, REFRESH_TIME_MS);
    return () => clearInterval(timer);
  }, []);

  const totalWallet = data?.totalWallet || 0;
  const listChain = data?.listChain || [];
  const listDay = data?.listDay || [];
  const totalTransaction = listDay.reduce((total, day) => total + day.total, 0);
  const volume = data?.volume || 0;
  const activeWallet = data?.activeWallet || 0;
  const idleWallet = Math.max(0, totalWallet - activeWallet);
  const activePercent = totalWallet
    ? Math.min(100, Math.round((activeWallet / totalWallet) * 100))
    : 0;

  return (
    <Wrapper>
      <div className="card">
        <div className="label">{translate("wallet.stats.totalWallets")}</div>
        <div className="value">
          <AnimatedNumber value={totalWallet} />
          {totalWallet > 0 && <ChainBar listChain={listChain} />}
        </div>

        {totalWallet > 0 && <ChainSummary listChain={listChain} />}
      </div>

      <div className="card">
        <div className="label">{translate("wallet.stats.transactions")}</div>
        <div className="value">
          <AnimatedNumber value={totalTransaction} />
          {totalTransaction > 0 && (
            <DayBars
              listDay={listDay.map((day) => ({
                date: day.date,
                value: day.total,
              }))}
            />
          )}
        </div>

        {totalTransaction > 0 && (
          <div className="detail">
            {(data?.totalSwap || 0).toLocaleString()}{" "}
            {translate("wallet.stats.swaps")} ·{" "}
            {(data?.totalTransfer || 0).toLocaleString()}{" "}
            {translate("wallet.stats.transfers")}
          </div>
        )}
      </div>

      <div className="card">
        <div className="label">{translate("wallet.stats.volume")}</div>
        <div className="value">
          <AnimatedNumber value={volume} format={USD_FORMAT} />
          {volume > 0 && (
            <DayBars
              listDay={listDay.map((day) => ({
                date: day.date,
                value: day.volume,
              }))}
              formatValue={formatUsd}
            />
          )}
        </div>

        {volume > 0 && (
          <div className="detail">
            {formatUsd(data?.volumeSwap || 0)}{" "}
            {translate("wallet.stats.swapped")} ·{" "}
            {formatUsd(data?.volumeTransfer || 0)}{" "}
            {translate("wallet.stats.transferred")}
          </div>
        )}
      </div>

      <div className="card">
        <div className="label">{translate("wallet.stats.activeWallets")}</div>
        <div className="value">
          <AnimatedNumber value={activeWallet} />
          {activeWallet > 0 && (
            <div className="ratio">
              <span className="used" style={{ flexGrow: activeWallet }} />
              {idleWallet > 0 && (
                <span className="idle" style={{ flexGrow: idleWallet }} />
              )}
            </div>
          )}
        </div>

        {activeWallet > 0 && (
          <div className="detail">
            {translate("wallet.stats.ofWallets")} {totalWallet.toLocaleString()}{" "}
            {translate("wallet.stats.wallets")} · {activePercent}%
          </div>
        )}
      </div>
    </Wrapper>
  );
};

export default WalletStats;
