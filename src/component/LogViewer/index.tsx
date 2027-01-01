import { Fragment, useEffect, useState } from "react";
import { connect } from "react-redux";
import { Tooltip } from "antd";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import { actSetIsShowLog } from "@/redux/systemLog";
import { isMotionReduced } from "@/service/bendingEdge";
import { PANEL_SLIDE_MS } from "@/component/Workflow/WorkflowAgentPanel/useAgentPanelMotion";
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
  const [isPanelMounted, setIsPanelMounted] = useState(isShowLog);

  useEffect(() => {
    if (isShowLog) {
      setIsPanelMounted(true);
      return undefined;
    }

    const closeTimeout = setTimeout(
      () => setIsPanelMounted(false),
      isMotionReduced() ? 0 : PANEL_SLIDE_MS,
    );
    return () => clearTimeout(closeTimeout);
  }, [isShowLog]);

  return (
    <Fragment>
      {(isShowLog || isPanelMounted) && <LogPanel isClosing={!isShowLog} />}

      <Tooltip
        title={isShowLog ? "" : translate("schedule.viewLog")}
        placement="left"
      >
        <LogToggleButtonWrapper
          className={isWorkflowAgentPanelOpen ? "hidden" : ""}
          isPressed={isShowLog}
          onClick={() => props?.actSetIsShowLog(!isShowLog)}
        >
          <span className="icon">
            <TerminalIcon className="open-icon" />
            <CloseIcon className="close-icon" />
          </span>
        </LogToggleButtonWrapper>
      </Tooltip>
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
