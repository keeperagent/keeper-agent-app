import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import { actSetIsFilterByWorkflow, ILogMessage } from "@/redux/systemLog";
import { ICampaign, IWorkflow } from "@/electron/type";
import {
  CompressIcon,
  ExpandIcon,
  FilterIcon,
  SearchIcon,
} from "@/component/Icon";
import { IconButton } from "@/component/Button";
import { bendEdge, isMotionReduced } from "@/service/bendingEdge";
import { filterByWorkflow, searchLogs } from "./filterLogs";
import LogTerminal from "./LogTerminal";
import { LogPanelWrapper, SearchBarWrapper } from "./style";

const BEND_RATIO = 0.2;
const SPRING_STIFFNESS = 200;
const SPRING_DAMPING = 15;

type IProps = {
  isSidebarOpen: boolean;
  isClosing: boolean;
  isFilterByWorkflow: boolean;
  logs: ILogMessage[];
  selectedCampaign: ICampaign | null;
  selectedWorkflow: IWorkflow | null;
  actSetIsFilterByWorkflow: (payload: boolean) => void;
};

const LogPanel = (props: IProps) => {
  const { isSidebarOpen, isFilterByWorkflow, logs } = props;
  const campaignId = props?.selectedCampaign?.id;
  const workflowId = props?.selectedWorkflow?.id;
  const { translate } = useTranslation();
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");

  const searchText = searchValue.trim();
  const canFilter = Boolean(campaignId || workflowId);
  const isFiltering = canFilter && isFilterByWorkflow;

  const displayedLogs = useMemo(() => {
    const listLog = isFiltering
      ? filterByWorkflow(logs, campaignId, workflowId)
      : logs;
    return searchLogs(listLog, searchText);
  }, [logs, isFiltering, campaignId, workflowId, searchText]);

  const viewKey = JSON.stringify([
    searchText,
    isFiltering,
    campaignId,
    workflowId,
  ]);

  const edgeRef = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const edge = edgeRef.current;
    const panel = edge?.parentElement;
    if (!edge || !panel || isMotionReduced()) {
      return undefined;
    }

    return bendEdge({
      host: panel,
      edge,
      getEdgeX: () => panel.getBoundingClientRect().top,
      insideX: 1,
      isTopEdge: true,
      bendRatio: BEND_RATIO,
      stiffness: SPRING_STIFFNESS,
      damping: SPRING_DAMPING,
    });
  }, [props?.isClosing, isFullScreen]);

  const onCloseSearch = () => {
    setIsSearchOpen(false);
    setSearchValue("");
  };

  return (
    <LogPanelWrapper
      isSidebarOpen={isSidebarOpen}
      isFullScreen={isFullScreen}
      className={props?.isClosing ? "closing" : ""}
    >
      <svg className="edge" ref={edgeRef} aria-hidden="true">
        <path className="edge-fill" />
        <path className="edge-line" />
      </svg>

      <div className="log-header">
        <span className="log-title">{translate("log.systemLog")}</span>

        <div className="log-header-actions">
          {canFilter && (
            <IconButton
              title={translate("log.filterByWorkflow")}
              icon={<FilterIcon />}
              className={isFilterByWorkflow ? "active" : ""}
              aria-pressed={isFilterByWorkflow}
              onClick={() =>
                props?.actSetIsFilterByWorkflow(!isFilterByWorkflow)
              }
            />
          )}

          <IconButton
            title={translate("log.search")}
            isTooltipHidden
            icon={<SearchIcon />}
            className={isSearchOpen ? "active" : ""}
            onClick={() => setIsSearchOpen(!isSearchOpen)}
          />

          <IconButton
            title={
              isFullScreen
                ? translate("workflow.exitFullscreen")
                : translate("workflow.fullscreen")
            }
            isTooltipHidden
            icon={isFullScreen ? <CompressIcon /> : <ExpandIcon />}
            onClick={() => setIsFullScreen(!isFullScreen)}
          />
        </div>
      </div>

      {isSearchOpen && (
        <SearchBarWrapper>
          <input
            className="search-input"
            placeholder={translate("log.filterPlaceholder")}
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            autoFocus
            spellCheck={false}
          />

          {searchText && (
            <span className="search-count">
              {displayedLogs.length}{" "}
              {displayedLogs.length !== 1
                ? translate("log.results")
                : translate("log.result")}
            </span>
          )}

          <div className="search-btn" onClick={onCloseSearch}>
            ✕
          </div>
        </SearchBarWrapper>
      )}

      <LogTerminal logs={displayedLogs} viewKey={viewKey} />
    </LogPanelWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    isSidebarOpen: state?.Layout?.isSidebarOpen,
    isFilterByWorkflow: state?.SystemLog?.isFilterByWorkflow,
    logs: state?.SystemLog?.logs,
    selectedCampaign: state?.Campaign?.selectedCampaign,
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
  }),
  { actSetIsFilterByWorkflow },
)(LogPanel);
