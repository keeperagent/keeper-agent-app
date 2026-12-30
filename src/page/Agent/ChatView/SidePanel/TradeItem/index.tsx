import { useEffect, useState } from "react";
import { useOpenExternalLink } from "@/hook";
import { IWalletActivity } from "@/electron/type";
import { getExplorerTxUrl } from "@/electron/constant";
import { EMPTY_STRING } from "@/config/constant";
import { truncateAddress } from "@/page/Agent/config";
import TokenLogo from "@/component/TokenLogo";
import {
  formatShortTime,
  formatTokenAmount,
  formatUsdValue,
  getTokenLogo,
} from "../util";

const ONE_MINUTE = 60 * 1000;

const getTokenName = (symbol?: string, address?: string): string => {
  if (symbol) {
    return symbol;
  }
  return address ? truncateAddress(address) : EMPTY_STRING;
};

type IProps = {
  trade: IWalletActivity;
};

const TradeItem = (props: IProps) => {
  const { trade } = props;
  const { openExternalLink } = useOpenExternalLink();
  const [currentTime, setCurrentTime] = useState(Date.now());

  // "2m" becomes "3m" while the chat stays open
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), ONE_MINUTE);
    return () => clearInterval(timer);
  }, []);

  const explorerUrl = getExplorerTxUrl(trade.chain, trade.txHash);
  const fromName = getTokenName(trade.token0Symbol, trade.token0Address);
  const toName = getTokenName(trade.token1Symbol, trade.token1Address);

  return (
    <div
      className={explorerUrl ? "row link" : "row"}
      onClick={explorerUrl ? () => openExternalLink(explorerUrl) : undefined}
    >
      <div className="line">
        <div className="pair">
          <TokenLogo
            symbol={fromName}
            logo={getTokenLogo(trade.chain, trade.token0Address)}
            size="1.4rem"
          />
          <span className="symbol">{fromName}</span>
          <span className="arrow">→</span>
          <TokenLogo
            symbol={toName}
            logo={getTokenLogo(trade.chain, trade.token1Address)}
            size="1.4rem"
          />
          <span className="symbol">{toName}</span>
        </div>
        <span className="value usd">
          {formatUsdValue(trade.token0UsdValue || trade.token1UsdValue)}
        </span>
      </div>

      <div className="line note">
        <span className="name">
          {formatTokenAmount(trade.token0Amount || "")} {fromName} ·{" "}
          {truncateAddress(trade.walletAddress || "")}
        </span>
        <span className="value time">
          {formatShortTime(trade.createAt || 0, currentTime)}
        </span>
        {explorerUrl && <span className="value open">↗</span>}
      </div>
    </div>
  );
};

export default TradeItem;
