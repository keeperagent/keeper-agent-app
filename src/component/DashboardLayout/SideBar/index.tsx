import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { connect } from "react-redux";
import {
  HomeIcon,
  ObjectGroupIcon,
  ScriptIcon,
  LinkIcon,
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
import { useGetListRunningWorkflow, useTranslation } from "@/hook";
import { SidebarWrapper } from "./style";
import MenuItem from "./MenuItem";
import MenuSection from "./MenuSection";
import UserInfo from "./UserInfo";
import { useMenuIndicator } from "./useMenuIndicator";
import { useSidebarMotion } from "./useSidebarMotion";

const LOGO_SIZE = 55;

interface IProps {
  isSidebarOpen: boolean;
  isAgentBusy: boolean;
  isWorkflowRunning: boolean;
  agentTab: string;
  actSetSidebarOpen: (payload: boolean) => void;
}

interface SidebarContentProps {
  isSidebarOpen: boolean;
  isBusy: boolean; // an agent or a workflow works now
  agentTab: string; // the last used tab of the Agent page
  translate: (key: string) => string;
}

const SidebarContent = ({
  isSidebarOpen,
  isBusy,
  agentTab,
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
            size={LOGO_SIZE}
            isCompact
            hasOpening={false}
            isInteractive={false}
            isFlapping={isLogoHovered || isBusy}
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
          url={`/dashboard/ask-agent?tab=${agentTab}`}
        />

        <MenuItem
          label={translate("sidebar.agentTask")}
          icon={<DistributeIcon />}
          url="/dashboard/agent-task"
        />

        <MenuSection title={translate("sidebar.section.automate")} />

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

        <MenuSection title={translate("sidebar.section.assets")} />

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

        <MenuSection title={translate("sidebar.section.system")} />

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
  const { isSidebarOpen, isAgentBusy, isWorkflowRunning, agentTab } = props;
  const { translate } = useTranslation();
  const sidebarRef = useRef<HTMLDivElement>(null);
  const edgeRef = useRef<SVGSVGElement>(null);
  const { getListRunningWorkflow } = useGetListRunningWorkflow();
  useSidebarMotion({ sidebarRef, edgeRef }, isSidebarOpen);

  // later changes come by themselves: a run starts, ends, is paused or continues
  useEffect(() => {
    getListRunningWorkflow();
  }, []);

  const onToggleSideBar = () => {
    props?.actSetSidebarOpen(!isSidebarOpen);
  };

  return (
    <SidebarWrapper ref={sidebarRef} className={!isSidebarOpen ? "close" : ""}>
      <SidebarContent
        isSidebarOpen={isSidebarOpen}
        isBusy={isAgentBusy || isWorkflowRunning}
        agentTab={agentTab}
        translate={translate}
      />

      <div className="footer">
        <UserInfo />

        <div className="toggle" onClick={onToggleSideBar}>
          <DoubleLeftArrowIcon />
        </div>
      </div>

      {/* the bending edge, only visible while the sidebar moves */}
      <svg className="edge" ref={edgeRef} aria-hidden="true">
        <path className="edge-fill" />
        <path className="edge-line" />
      </svg>
    </SidebarWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    isSidebarOpen: state.Layout?.isSidebarOpen,
    isAgentBusy: state.AgentSupervisor?.isAgentBusy,
    agentTab: state.Agent?.activeTab || "AGENT",
    // a run that waits in the queue or is paused does not count
    isWorkflowRunning: state.WorkflowRunner?.listRunningWorkflow.some(
      (running) => !running.isWaiting && !running.isPaused,
    ),
  }),
  {
    actSetSidebarOpen,
  },
)(Sidebar);
