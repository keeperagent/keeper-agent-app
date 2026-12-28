import { Fragment } from "react";
import { connect } from "react-redux";
import { Tooltip } from "antd";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import { actSetIsShowLog } from "@/redux/systemLog";
import { TerminalIcon, CloseIcon } from "@/component/Icon";
import LogPanel from "./LogPanel";
import { LogToggleButtonWrapper } from "./style";

type IProps = {
  isShowLog: boolean;
  isWorkflowAgentPanelOpen: boolean;
  actSetIsShowLog: (payload: boolean) => void;
};

const LogViewer = (props: IProps) => {
  const { isShowLog, isWorkflowAgentPanelOpen } = props;
  const { translate } = useTranslation();

  return (
    <Fragment>
      {isShowLog && <LogPanel />}

      {!isWorkflowAgentPanelOpen && (
        <Tooltip
          title={isShowLog ? translate("close") : translate("schedule.viewLog")}
          placement="left"
        >
          <LogToggleButtonWrapper
            isPressed={isShowLog}
            onClick={() => props?.actSetIsShowLog(!isShowLog)}
          >
            <span className="icon">
              {isShowLog ? <CloseIcon /> : <TerminalIcon />}
            </span>
          </LogToggleButtonWrapper>
        </Tooltip>
      )}
    </Fragment>
  );
};

export default connect(
  (state: RootState) => ({
    isShowLog: state?.SystemLog?.isShowLog,
    isWorkflowAgentPanelOpen: Boolean(
      state?.WorkflowRunner?.isWorkflowAgentPanelOpen,
    ),
  }),
  { actSetIsShowLog },
)(LogViewer);
