import { useMemo, useState } from "react";
import { connect } from "react-redux";
import { Switch, Tooltip } from "antd";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import { actSetIsFilterByWorkflow, ILogMessage } from "@/redux/systemLog";
import { ICampaign, IWorkflow } from "@/electron/type";
import { CompressIcon, ExpandIcon, SearchIcon } from "@/component/Icon";
import { filterByWorkflow, searchLogs } from "./filterLogs";
import LogTerminal from "./LogTerminal";
import { LogPanelWrapper, SearchBarWrapper } from "./style";

type IProps = {
  isSidebarOpen: boolean;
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

  const onCloseSearch = () => {
    setIsSearchOpen(false);
    setSearchValue("");
  };

  return (
    <LogPanelWrapper isSidebarOpen={isSidebarOpen} isFullScreen={isFullScreen}>
      <div className="log-header">
        <span className="log-title">{translate("log.systemLog")}</span>

        <div className="log-header-actions">
          {canFilter && (
            <Tooltip title={translate("log.filterByWorkflow")}>
              <span className="log-filter-toggle">
                <Switch
                  size="small"
                  checked={isFilterByWorkflow}
                  onChange={props?.actSetIsFilterByWorkflow}
                />
              </span>
            </Tooltip>
          )}

          <span
            className={`header-btn${isSearchOpen ? " active" : ""}`}
            onClick={() => setIsSearchOpen(!isSearchOpen)}
          >
            <SearchIcon />
          </span>

          <Tooltip
            title={
              isFullScreen
                ? translate("workflow.exitFullscreen")
                : translate("workflow.fullscreen")
            }
          >
            <span
              className="header-btn"
              onClick={() => setIsFullScreen(!isFullScreen)}
              role="button"
              tabIndex={0}
            >
              {isFullScreen ? <CompressIcon /> : <ExpandIcon />}
            </span>
          </Tooltip>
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
