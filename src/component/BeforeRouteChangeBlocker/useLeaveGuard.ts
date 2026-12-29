import { useDispatch, useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import qs from "qs";
import { RootState } from "@/redux/store";
import { actSetAlertBeforeQuit } from "@/redux/workflowRunner";
import { WORKFLOW_PATHNAME, CAMPAIGN_PATHNAME } from "@/config/constant";
import { setPendingNavigation } from "./pendingNavigation";

/**
 * Runs an action that leaves the page, e.g. open another page or lock the screen.
 * In the workflow editor with unsaved changes, it first asks to save them.
 */
export const useLeaveGuard = () => {
  const dispatch = useDispatch();
  const { pathname, search } = useLocation();
  const { workflowId } = qs.parse(search, { ignoreQueryPrefix: true });
  const hasUnsavedChange = useSelector((state: RootState) => {
    const { flowData, isSaved } = state?.WorkflowRunner || {};
    const changeCount =
      (flowData?.past?.length || 0) + (flowData?.future?.length || 0);
    return !isSaved && changeCount > 0;
  });

  const isWorkflowEditor =
    workflowId !== undefined &&
    (pathname.includes(WORKFLOW_PATHNAME) ||
      pathname.includes(CAMPAIGN_PATHNAME));

  return (onLeave: () => void) => {
    if (!isWorkflowEditor || !hasUnsavedChange) {
      onLeave();
      return;
    }

    setPendingNavigation(onLeave);
    dispatch(actSetAlertBeforeQuit(true));
  };
};
