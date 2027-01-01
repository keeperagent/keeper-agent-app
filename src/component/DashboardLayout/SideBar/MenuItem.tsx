import { ReactNode } from "react";
import { Tooltip } from "antd";
import { connect } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { RootState } from "@/redux/store";
import { actSetSidebarOpen } from "@/redux/layout";
import { MenuItemWrapper } from "./style";
import { formatPathName } from "./util";
import BeforeRouteChangeBlocker from "../../BeforeRouteChangeBlocker";

interface MenuItemProps {
  label: string;
  icon: ReactNode;
  notification?: string;
  notificationColor?: string;
  url: string;
  isSidebarOpen?: boolean;
  isLightMode?: boolean;
  actSetSidebarOpen?: any;
}

const MenuItem = (props: MenuItemProps) => {
  const { label, icon: Icon, url, isSidebarOpen, isLightMode } = props;
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  const active = formatPathName(url) === pathname;
  const isSameView = `${pathname}${search}` === url;

  const onClick = () => {
    navigate(url, { replace: isSameView });
  };

  const menuItemContent = (
    <MenuItemWrapper
      className={active ? "menu-item-wrapper active" : "menu-item-wrapper"}
      isLightMode={isLightMode}
    >
      <div className="menu-item single">
        <span className="menu-item__icon">{Icon}</span>

        <span className="menu-item__label">{label}</span>
      </div>
    </MenuItemWrapper>
  );

  return (
    <BeforeRouteChangeBlocker onClick={onClick}>
      <Tooltip title={isSidebarOpen ? "" : label} placement="right">
        {menuItemContent}
      </Tooltip>
    </BeforeRouteChangeBlocker>
  );
};

export default connect(
  (state: RootState) => ({
    isSidebarOpen: state.Layout.isSidebarOpen,
    isLightMode: state.Layout.isLightMode,
  }),
  { actSetSidebarOpen },
)(MenuItem);
