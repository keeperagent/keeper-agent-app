import { useEffect } from "react";
import dayjs from "dayjs";
import { Popover } from "antd";
import { AnimatedNumber } from "@/component";
import { useGetWalletStats, useTranslation } from "@/hook";
import { CHAIN_TYPE, PORTFOLIO_APP } from "@/electron/constant";
import { getChainConfig } from "@/service/util";
import { LOCALE } from "@/language";
import { Wrapper } from "@/component/StatCards/style";
import { ChainList } from "./style";

const REFRESH_TIME_MS = 30_000;
const MAX_CHAIN_ON_CARD = 2;

const CHAIN_BY_PORTFOLIO_APP: Record<
  string,
  { name: string; className: string; chainType: CHAIN_TYPE }
> = {
  [PORTFOLIO_APP.DEBANK]: {
    name: "EVM",
    className: "chain-evm",
    chainType: CHAIN_TYPE.EVM,
  },
  [PORTFOLIO_APP.SOL_SCAN]: {
    name: "Solana",
    className: "chain-solana",
    chainType: CHAIN_TYPE.SOLANA,
  },
  [PORTFOLIO_APP.SUI_VISION]: {
    name: "Sui",
    className: "chain-sui",
    chainType: CHAIN_TYPE.SUI,
  },
  [PORTFOLIO_APP.APTOS_EXPLORER]: {
    name: "Aptos",
    className: "chain-aptos",
    chainType: CHAIN_TYPE.APTOS,
  },
};

const LIST_CHAIN_CONFIG = getChainConfig(LOCALE.EN);

// the chain logo, or a grey dot for wallets without a known chain
const renderChainMark = (chainType?: CHAIN_TYPE) => {
  const chainConfig = LIST_CHAIN_CONFIG.find(
    (config) => config.key === chainType,
  );
  if (!chainConfig) {
    return <span className="dot chain-other" />;
  }
  return <img src={chainConfig.image} alt="" className="logo" />;
};

const USD_FORMAT: Intl.NumberFormatOptions = {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
};

const formatUsd = (value: number): string =>
  value.toLocaleString("en-US", USD_FORMAT);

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
  const listChain = (data?.listChain || []).map((chain) => ({
    total: chain.total,
    name:
      CHAIN_BY_PORTFOLIO_APP[chain.portfolioApp]?.name ||
      translate("wallet.stats.other"),
    className:
      CHAIN_BY_PORTFOLIO_APP[chain.portfolioApp]?.className || "chain-other",
    chainType: CHAIN_BY_PORTFOLIO_APP[chain.portfolioApp]?.chainType,
  }));
  const hiddenChainCount = listChain.length - MAX_CHAIN_ON_CARD;

  const listDay = (data?.listDay || []).map((day) => ({
    date: day.date,
    total: day.total,
    volume: day.volume || 0,
  }));
  const totalTransaction = listDay.reduce((total, day) => total + day.total, 0);
  const maxDayTotal = Math.max(1, ...listDay.map((day) => day.total));
  const volume = data?.volume || 0;
  const maxDayVolume = Math.max(1, ...listDay.map((day) => day.volume));
  const activeWallet = data?.activeWallet || 0;
  const idleWallet = Math.max(0, totalWallet - activeWallet);
  const activePercent = totalWallet
    ? Math.min(100, Math.round((activeWallet / totalWallet) * 100))
    : 0;

  const renderChainList = () => (
    <ChainList>
      {listChain.map((chain) => (
        <div key={chain.name} className="row">
          {renderChainMark(chain.chainType)}
          <span className="name">{chain.name}</span>
          <span>{chain.total.toLocaleString()}</span>
          <span className="percent">
            {Math.round((chain.total / totalWallet) * 100)}%
          </span>
        </div>
      ))}
    </ChainList>
  );

  return (
    <Wrapper>
      <div className="card">
        <div className="label">{translate("wallet.stats.totalWallets")}</div>
        <div className="value">
          <AnimatedNumber value={totalWallet} />
          {totalWallet > 0 && (
            <div className="ratio">
              {listChain.map((chain) => (
                <span
                  key={chain.name}
                  className={chain.className}
                  style={{ flexGrow: chain.total }}
                />
              ))}
            </div>
          )}
        </div>

        {totalWallet > 0 && (
          <Popover content={renderChainList()} placement="bottomLeft">
            <div className="detail chains" tabIndex={0}>
              {listChain.slice(0, MAX_CHAIN_ON_CARD).map((chain) => (
                <span key={chain.name} className="chain">
                  {renderChainMark(chain.chainType)}
                  {chain.total.toLocaleString()} {chain.name}
                </span>
              ))}
              {hiddenChainCount > 0 && <span>+{hiddenChainCount} ▾</span>}
            </div>
          </Popover>
        )}
      </div>

      <div className="card">
        <div className="label">{translate("wallet.stats.transactions")}</div>
        <div className="value">
          <AnimatedNumber value={totalTransaction} />
          {totalTransaction > 0 && (
            <div className="bars dense">
              {listDay.map((day) => (
                <div
                  key={day.date}
                  className="bar"
                  title={`${dayjs(day.date).format("DD/MM")}: ${day.total}`}
                >
                  {day.total > 0 && (
                    <span
                      className="total"
                      style={{ height: `${(day.total / maxDayTotal) * 100}%` }}
                    />
                  )}
                  {day.total === 0 && <span className="empty-bar" />}
                </div>
              ))}
            </div>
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
            <div className="bars dense">
              {listDay.map((day) => (
                <div
                  key={day.date}
                  className="bar"
                  title={`${dayjs(day.date).format("DD/MM")}: ${formatUsd(day.volume)}`}
                >
                  {day.volume > 0 && (
                    <span
                      className="total"
                      style={{
                        height: `${(day.volume / maxDayVolume) * 100}%`,
                      }}
                    />
                  )}
                  {day.volume === 0 && <span className="empty-bar" />}
                </div>
              ))}
            </div>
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
