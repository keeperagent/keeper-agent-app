import _ from "lodash";
import { connect } from "react-redux";
import { useTranslation } from "@/hook";
import { RootState } from "@/redux/store";
import { actSaveTokenAddress } from "@/redux/agent";
import { WALLET_BALANCE_STATUS } from "@/electron/constant";
import { IWalletBalance } from "@/electron/type";
import { RefreshIcon } from "@/component/Icon";
import { useChangeTint } from "../useChangeTint";
import UsdValue from "../UsdValue";
import TokenList from "./TokenList";
import WalletCount from "./WalletCount";

type IProps = {
  balance: IWalletBalance;
  onReload: () => void;
  onLoadAll: () => void;
  chosenTokenAddress: string;
  actSaveTokenAddress: (tokenAddress: string) => void;
};

const BalanceSection = (props: IProps) => {
  const {
    balance,
    onReload,
    onLoadAll,
    chosenTokenAddress,
    actSaveTokenAddress,
  } = props;
  const { status, totalUsdValue, isLoading, listToken, otherToken } = balance;
  const { translate } = useTranslation();
  const shownTotal = totalUsdValue === null ? null : _.round(totalUsdValue, 2);
  const totalRef = useChangeTint<HTMLDivElement>(shownTotal || 0, isLoading);

  const onClickToken = (tokenAddress: string) => {
    actSaveTokenAddress(
      tokenAddress === chosenTokenAddress ? "" : tokenAddress,
    );
  };

  return (
    <div className="section">
      <div className="title">
        <span>{translate("agent.totalBalance")}</span>
        {status === WALLET_BALANCE_STATUS.OK && (
          <button
            type="button"
            className={isLoading ? "reload loading" : "reload icon-motion"}
            onClick={onReload}
            disabled={isLoading}
          >
            <RefreshIcon color="currentColor" width={12} height={12} />
          </button>
        )}
      </div>

      <div className="total" ref={totalRef}>
        <UsdValue value={shownTotal} />
      </div>

      <WalletCount balance={balance} onLoadAll={onLoadAll} />

      <TokenList
        listToken={listToken}
        isLoading={isLoading}
        chosenTokenAddress={chosenTokenAddress}
        onClickToken={onClickToken}
      />

      {otherToken.count > 0 && (
        <div className="row">
          <div className="line note">
            <span className="name">
              {otherToken.count}{" "}
              {otherToken.count === 1
                ? translate("agent.otherToken")
                : translate("agent.otherTokens")}
            </span>
            <span className="value">
              <UsdValue value={otherToken.usdValue} />
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default connect(
  (state: RootState) => {
    const agentProfileId = state?.Agent?.selectedAgentProfile?.id;
    const agentContext = agentProfileId
      ? state?.Agent?.agentContextMap?.[agentProfileId]
      : null;

    return { chosenTokenAddress: agentContext?.tokenAddress || "" };
  },
  { actSaveTokenAddress },
)(BalanceSection);
