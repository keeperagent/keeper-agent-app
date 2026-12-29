import _ from "lodash";
import { connect } from "react-redux";
import { useTranslation } from "@/hook";
import { RootState } from "@/redux/store";
import { actSaveTokenAddress } from "@/redux/agent";
import AnimatedNumber from "@/component/AnimatedNumber";
import { IWalletBalance } from "../type";
import { useChangeTint } from "../useChangeTint";
import { USD_FORMAT_OPTION } from "../util";
import TokenList from "./TokenList";

type IProps = {
  balance: IWalletBalance;
  chosenTokenAddress: string;
  actSaveTokenAddress: (tokenAddress: string) => void;
};

const BalanceSection = (props: IProps) => {
  const { balance, chosenTokenAddress, actSaveTokenAddress } = props;
  const { walletLabel, totalUsdValue, listToken, otherToken } = balance;
  const { translate } = useTranslation();
  const shownTotal = _.round(totalUsdValue, 2);
  const totalRef = useChangeTint<HTMLDivElement>(shownTotal);

  const onClickToken = (tokenAddress: string) => {
    actSaveTokenAddress(
      tokenAddress === chosenTokenAddress ? "" : tokenAddress,
    );
  };

  return (
    <div className="section">
      <div className="title">
        <span>
          {translate("agent.totalBalance")} ({walletLabel})
        </span>
      </div>

      <div className="total" ref={totalRef}>
        <AnimatedNumber value={shownTotal} format={USD_FORMAT_OPTION} />
      </div>

      <TokenList
        listToken={listToken}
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
              <AnimatedNumber
                value={otherToken.usdValue}
                format={USD_FORMAT_OPTION}
              />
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
