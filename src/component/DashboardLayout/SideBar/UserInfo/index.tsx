import { Dropdown } from "antd";
import type { MenuProps } from "antd";
import { connect } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { RootState } from "@/redux/store";
import { actSetMasterKeyUnlocked } from "@/redux/session";
import { getTranslateContent } from "@/service/util";
import { useTranslation } from "@/hook";
import { MESSAGE } from "@/electron/constant";
import { LAST_ROUTE_BEFORE_LOCK_KEY } from "@/config/constant";
import { useLeaveGuard } from "@/component/BeforeRouteChangeBlocker/useLeaveGuard";
import { UserInfoWrapper } from "./style";

const APP_VERSION = "1.0.0";

const UserInfo = (props: any) => {
  const { user, isSidebarOpen } = props;
  const navigate = useNavigate();
  const location = useLocation();
  const { locale } = useTranslation();
  const leavePage = useLeaveGuard();

  const onLogout = () => {
    navigate("/logout");
  };

  const onLockScreen = () => {
    const currentPath = location.pathname + location.search + location.hash;
    sessionStorage.setItem(LAST_ROUTE_BEFORE_LOCK_KEY, currentPath);

    window?.electron?.send(MESSAGE.LOCK_MASTER_PASSWORD);
    props.actSetMasterKeyUnlocked(false);
    navigate("/master-password");
  };

  const items: MenuProps["items"] = [
    {
      key: "lockscreen",
      label: "Lock screen",
      onClick: () => leavePage(onLockScreen),
    },
    {
      key: "logout",
      label: "Log out",
      onClick: () => leavePage(onLogout),
    },
  ];

  const displayName = user?.username || user?.email || "Account";
  const initial = displayName.charAt(0).toUpperCase();
  const tierName =
    getTranslateContent(user?.tierStatus?.pricingTier?.name, locale) || "";

  return (
    <UserInfoWrapper>
      <Dropdown
        menu={{ items }}
        placement="topLeft"
        trigger={["click"]}
        styles={{ root: { minWidth: 150 } }}
      >
        <div className="user" data-tut="reactour-step-4">
          <div className="user-avatar">{initial}</div>
          {isSidebarOpen && (
            <div className="user-detail">
              <div className="user-name">{displayName}</div>
              <div className="user-note">
                {tierName ? `${tierName} · v${APP_VERSION}` : `v${APP_VERSION}`}
              </div>
            </div>
          )}
        </div>
      </Dropdown>
    </UserInfoWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    user: state?.Auth?.user,
    isSidebarOpen: state?.Layout?.isSidebarOpen,
  }),
  { actSetMasterKeyUnlocked },
)(UserInfo);
