import { Fragment, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { connect } from "react-redux";
import {
  HomeIcon,
  ObjectGroupIcon,
  ScriptIcon,
  LinkIcon,
  DoubleRightArrowIcon,
  DoubleLeftArrowIcon,
  WalletIcon,
  MixIcon,
  RocketIcon,
  PreferencesIcon,
  ClockIcon,
  AgentIcon,
  DistributeIcon,
  PipelineIcon,
} from "@/component/Icon";
import { RootState } from "@/redux/store";
import Mascot from "@/component/Mascot";
import { actSetSidebarOpen } from "@/redux/layout";
import { useTranslation } from "@/hook";
import { SidebarWrapper } from "./style";
import MenuItem from "./MenuItem";
import MenuSection from "./MenuSection";
import UserInfo from "./UserInfo";
import { useMenuIndicator } from "./useMenuIndicator";

const LOGO_SIZE = 55;
const LOGO_SIZE_COLLAPSED = 40;

interface IProps {
  isSidebarOpen: boolean;
  isAgentBusy: boolean;
  actSetSidebarOpen: (payload: boolean) => void;
}

interface SidebarContentProps {
  isSidebarOpen: boolean;
  isAgentBusy: boolean;
  translate: (key: string) => string;
}

const SidebarContent = ({
  isSidebarOpen,
  isAgentBusy,
  translate,
}: SidebarContentProps) => {
  const { pathname } = useLocation();
  const menuRef = useRef<HTMLUListElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const ghostRef = useRef<HTMLSpanElement>(null);
  const [isLogoHovered, setIsLogoHovered] = useState(false);
  const { onMouseOver, onMouseLeave } = useMenuIndicator(
    { menuRef, indicatorRef, ghostRef },
    pathname,
    isSidebarOpen,
  );

  return (
    <Fragment>
      <Link to="/dashboard/home">
        <div
          className="logo-wrapper"
          onMouseEnter={() => setIsLogoHovered(true)}
          onMouseLeave={() => setIsLogoHovered(false)}
        >
          <Mascot
            className="logo"
            size={isSidebarOpen ? LOGO_SIZE : LOGO_SIZE_COLLAPSED}
            isCompact
            hasOpening={false}
            isInteractive={false}
            isFlapping={isLogoHovered || isAgentBusy}
          />

          <div className="text">
            <div style={{ marginBottom: "0.3rem" }}>Keeper</div>
            <div>Agent</div>
          </div>
        </div>
      </Link>

      <ul
        className="menu"
        ref={menuRef}
        onMouseOver={onMouseOver}
        onMouseLeave={onMouseLeave}
      >
        {/* a faint pill that follows the item under the cursor */}
        <span className="menu-ghost" ref={ghostRef} aria-hidden="true" />
        {/* the active item's highlight, shared: it travels between items */}
        <span
          className="menu-indicator"
          ref={indicatorRef}
          aria-hidden="true"
        />

        <MenuItem
          label={translate("sidebar.dashboard")}
          icon={<HomeIcon />}
          url="/dashboard/home"
        />

        <MenuItem
          label={translate("sidebar.askAgent")}
          icon={<AgentIcon />}
          url="/dashboard/ask-agent"
        />

        <MenuItem
          label={translate("sidebar.agentTask")}
          icon={<DistributeIcon />}
          url="/dashboard/agent-task"
        />

        <MenuSection
          title={translate("sidebar.section.automate")}
          isSidebarOpen={isSidebarOpen}
        />

        <MenuItem
          label={translate("sidebar.workflow")}
          icon={<ScriptIcon />}
          url="/dashboard/workflow"
        />

        <MenuItem
          label={translate("sidebar.pipeline")}
          icon={<PipelineIcon />}
          url="/dashboard/pipeline"
        />

        <MenuItem
          label={translate("sidebar.campaign")}
          icon={<RocketIcon />}
          url="/dashboard/campaign"
        />

        <MenuItem
          label={translate("sidebar.schedule")}
          icon={<ClockIcon />}
          url="/dashboard/schedule"
        />

        <MenuSection
          title={translate("sidebar.section.assets")}
          isSidebarOpen={isSidebarOpen}
        />

        <MenuItem
          label={translate("sidebar.wallet")}
          icon={<WalletIcon />}
          url="/dashboard/wallet"
        />

        <MenuItem label="Profile" icon={<MixIcon />} url="/dashboard/profile" />

        <MenuItem
          label={translate("sidebar.resources")}
          icon={<ObjectGroupIcon />}
          url="/dashboard/resource"
        />

        <MenuSection
          title={translate("sidebar.section.system")}
          isSidebarOpen={isSidebarOpen}
        />

        <MenuItem
          label={translate("sidebar.connections")}
          icon={<LinkIcon />}
          url="/dashboard/connections"
        />

        <MenuItem
          label={translate("sidebar.preference")}
          icon={<PreferencesIcon />}
          url="/dashboard/setting"
        />
      </ul>
    </Fragment>
  );
};

const Sidebar = (props: IProps) => {
  const { isSidebarOpen, isAgentBusy } = props;
  const { translate } = useTranslation();

  const onToggleSideBar = () => {
    props?.actSetSidebarOpen(!isSidebarOpen);
  };

  return (
    <SidebarWrapper className={!isSidebarOpen ? "close" : ""}>
      <SidebarContent
        isSidebarOpen={isSidebarOpen}
        isAgentBusy={isAgentBusy}
        translate={translate}
      />

      <div className="footer">
        <UserInfo />

        <div className="toggle" onClick={onToggleSideBar}>
          {isSidebarOpen ? <DoubleLeftArrowIcon /> : <DoubleRightArrowIcon />}
        </div>
      </div>
    </SidebarWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    isSidebarOpen: state.Layout?.isSidebarOpen,
    isAgentBusy: state.AgentSupervisor?.isAgentBusy,
  }),
  {
    actSetSidebarOpen,
  },
)(Sidebar);
