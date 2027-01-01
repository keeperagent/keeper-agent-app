import { useEffect, useState } from "react";
import { Tabs } from "antd";
import { connect } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import qs from "qs";
import { RootState } from "@/redux/store";
import { actSetPageName } from "@/redux/layout";
import { useTranslation } from "@/hook";
import { TabRow } from "@/style/layout";
import { WalletPageWrapper } from "./style";
import { VIEW_MODE } from "./constant";
import WalletGroup from "./WalletGroup";
import ManageWallet from "./ManageWallet";
import WalletActivityView from "./WalletActivityView";

const WalletPage = (props: any) => {
  const [actionContainer, setActionContainer] = useState<HTMLElement | null>(
    null,
  );
  const location = useLocation();
  const { search } = location;
  const { translate } = useTranslation();
  const { mode, groupID } = qs.parse(search, { ignoreQueryPrefix: true });
  const navigate = useNavigate();
  const viewMode =
    mode && mode !== "undefined" ? mode.toString() : VIEW_MODE.WALLET_GROUP;
  const [contentMode, setContentMode] = useState("");

  useEffect(() => {
    props?.actSetPageName(translate("sidebar.wallet"));
  }, [translate]);

  useEffect(() => {
    const timer = setTimeout(() => setContentMode(viewMode), 0);
    return () => clearTimeout(timer);
  }, [viewMode]);

  const onChangeViewMode = (mode: any) => {
    navigate(`/dashboard/wallet?group=${groupID}&mode=${mode}`);
  };

  const renderContent = () => {
    if (contentMode !== viewMode) {
      return null;
    }
    if (viewMode === VIEW_MODE.WALLET_ACTIVITY) {
      return <WalletActivityView />;
    }
    if (viewMode === VIEW_MODE.WALLET) {
      return <ManageWallet actionContainer={actionContainer} />;
    }
    return <WalletGroup />;
  };

  return (
    <WalletPageWrapper>
      <TabRow>
        <Tabs
          activeKey={viewMode}
          items={[
            {
              key: VIEW_MODE.WALLET_GROUP,
              label: translate("wallet.walletGroup"),
            },
            {
              key: VIEW_MODE.WALLET,
              label: translate("wallet.allWallet"),
            },
            {
              key: VIEW_MODE.WALLET_ACTIVITY,
              label: translate("wallet.activity"),
            },
          ]}
          onChange={onChangeViewMode}
        />

        <div className="tab-action" ref={setActionContainer} />
      </TabRow>

      <div className="tab-content">{renderContent()}</div>
    </WalletPageWrapper>
  );
};

export default connect((_state: RootState) => ({}), { actSetPageName })(
  WalletPage,
);
