import { useMemo, useState } from "react";
import {
  IToolProgress,
  IWalletProgress,
  TOOL_STOP_STATE,
  WALLET_PROGRESS_STATUS,
} from "@/electron/type";
import { getExplorerTxUrl } from "@/electron/constant";
import { useOpenExternalLink, useTranslation } from "@/hook";
import AnimatedNumber from "@/component/AnimatedNumber";
import { truncateAddress } from "@/page/Agent/config";
import { countProgress, getTimeLeft, sortWallet } from "./util";
import { Wrapper } from "./style";

const MAX_WALLET_OPEN = 10;

const mapStatusText: Record<WALLET_PROGRESS_STATUS, string> = {
  [WALLET_PROGRESS_STATUS.WAITING]: "agent.progressWaiting",
  [WALLET_PROGRESS_STATUS.RUNNING]: "agent.progressRunning",
  [WALLET_PROGRESS_STATUS.DONE]: "agent.progressDone",
  [WALLET_PROGRESS_STATUS.FAILED]: "agent.progressFailed",
  [WALLET_PROGRESS_STATUS.SKIPPED]: "agent.progressSkipped",
};

type IProps = {
  progress: IToolProgress;
  isRunning: boolean;
  elapsedMs: number;
};

const WalletProgress = (props: IProps) => {
  const { progress, isRunning, elapsedMs } = props;
  const { listWallet, stopState, chain } = progress;
  const { translate } = useTranslation();
  const { openExternalLink } = useOpenExternalLink();
  const [isListOpen, setListOpen] = useState(
    listWallet.length <= MAX_WALLET_OPEN,
  );

  const [isAnimated] = useState(isRunning);

  const count = useMemo(() => countProgress(listWallet), [listWallet]);
  const listSortedWallet = useMemo(
    () => (isListOpen ? sortWallet(listWallet) : []),
    [listWallet, isListOpen],
  );

  const getSideText = (): string => {
    if (stopState === TOOL_STOP_STATE.STOPPED) {
      return translate("agent.progressStopped");
    }
    if (stopState === TOOL_STOP_STATE.STOPPING) {
      return translate("agent.progressStopping");
    }
    const timeLeft = isRunning ? getTimeLeft(count, elapsedMs) : "";
    return timeLeft ? `${timeLeft} ${translate("agent.progressLeft")}` : "";
  };

  const getStatusText = (status: WALLET_PROGRESS_STATUS): string => {
    const isNeverStarted =
      stopState === TOOL_STOP_STATE.STOPPED &&
      status === WALLET_PROGRESS_STATUS.WAITING;
    return translate(
      isNeverStarted ? "agent.progressNotStarted" : mapStatusText[status],
    );
  };

  const renderNumber = (value: number) =>
    isAnimated ? <AnimatedNumber value={value} /> : value;

  const listPart = [
    { status: WALLET_PROGRESS_STATUS.DONE, total: count.done },
    { status: WALLET_PROGRESS_STATUS.FAILED, total: count.failed },
    { status: WALLET_PROGRESS_STATUS.SKIPPED, total: count.skipped },
  ].filter((part) => part.total > 0);

  const renderWallet = (wallet: IWalletProgress) => {
    const explorerUrl = getExplorerTxUrl(chain, wallet.txHash);
    return (
      <div
        key={wallet.walletAddress}
        className={explorerUrl ? "wallet link" : "wallet"}
        onClick={explorerUrl ? () => openExternalLink(explorerUrl) : undefined}
      >
        <span className={`dot ${wallet.status}`} />
        <span className="address">{truncateAddress(wallet.walletAddress)}</span>
        <span className="note" title={wallet.note}>
          {wallet.note || getStatusText(wallet.status)}
        </span>
      </div>
    );
  };

  return (
    <Wrapper>
      <div className="top">
        <span>
          {renderNumber(count.finished)} {translate("agent.balanceOf")}{" "}
          {count.total} {translate("agent.balanceWallets")}
        </span>
        <span className="side">{getSideText()}</span>
      </div>

      <div className="bar">
        {listPart.map((part) => (
          <span
            key={part.status}
            className={`part ${part.status}`}
            style={{ width: `${(part.total / count.total) * 100}%` }}
          />
        ))}
      </div>

      <div className="bottom">
        {listPart.map((part) => (
          <span key={part.status} className="count">
            <span className={`dot ${part.status}`} />
            <span>
              {renderNumber(part.total)}{" "}
              {getStatusText(part.status).toLowerCase()}
            </span>
          </span>
        ))}
        <button
          type="button"
          className="toggle"
          onClick={() => setListOpen(!isListOpen)}
        >
          {translate(
            isListOpen
              ? "agent.progressHideWallets"
              : "agent.progressShowWallets",
          )}
        </button>
      </div>

      {isListOpen && (
        <div className="list-wallet">{listSortedWallet.map(renderWallet)}</div>
      )}
    </Wrapper>
  );
};

export default WalletProgress;
