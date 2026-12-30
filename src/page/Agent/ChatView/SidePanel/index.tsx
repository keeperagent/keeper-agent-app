import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/hook";
import { VIEW_MODE } from "@/page/Wallet/constant";
import BalanceSection from "./BalanceSection";
import TradeList from "./TradeList";
import { ISidePanelData } from "./type";
import { Wrapper } from "./style";

type IProps = {
  data: ISidePanelData;
  isInPopover?: boolean;
};

const SidePanel = (props: IProps) => {
  const { data, isInPopover = false } = props;
  const { walletKey, listTrade, balance, balanceKey } = data;
  const { translate } = useTranslation();
  const navigate = useNavigate();

  const onViewAllTrade = () => {
    navigate(`/dashboard/wallet?mode=${VIEW_MODE.WALLET_ACTIVITY}`);
  };

  return (
    <Wrapper $isInPopover={isInPopover}>
      {balance && (
        <BalanceSection
          key={balanceKey}
          balance={balance}
          onReload={data.onReloadBalance}
          onLoadAll={data.onLoadAllBalance}
        />
      )}
      {listTrade.length > 0 && (
        <div className="section trade">
          <div className="title">
            <span>{translate("agent.latestTrades")}</span>
            <button type="button" className="view-all" onClick={onViewAllTrade}>
              {translate("agent.viewAll")}
            </button>
          </div>

          <TradeList key={walletKey} listTrade={listTrade} />
        </div>
      )}
    </Wrapper>
  );
};

export default SidePanel;
