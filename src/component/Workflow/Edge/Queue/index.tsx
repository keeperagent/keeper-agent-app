import { useMemo, useEffect } from "react";
import { connect, useStore } from "react-redux";
import {
  actSaveSelectedEdge,
  actSaveSelectedNode,
  actSetModalQueueOpen,
  threadCountSelector,
} from "@/redux/workflowRunner";
import { RootState } from "@/redux/store";
import { ICampaign, IWorkflow } from "@/electron/type";
import { useTranslation } from "@/hook";
import { QueueWrapper } from "./style";

type IQueueProps = {
  edgeID: string;
  style?: React.CSSProperties;
  conditionLabel?: string;
  conditionColor?: string;
  maxConcurrency?: number;
  numberOfFlowProfile: number;
  selected: boolean;
  actSaveSelectedEdge: (payload: string | null) => void;
  actSaveSelectedNode: (payload: string | null) => void;
  selectedWorkflow: IWorkflow | null;
  selectedCampaign: ICampaign | null;
  actSetModalQueueOpen: (payload: boolean) => any;
};

const Queue = (props: IQueueProps) => {
  const { translate } = useTranslation();
  const store = useStore<RootState>();
  const {
    style,
    selectedWorkflow,
    numberOfFlowProfile,
    edgeID,
    selected,
    selectedCampaign,
    conditionLabel,
    conditionColor,
  } = props;

  useEffect(() => {
    if (selected) {
      props?.actSaveSelectedEdge(edgeID);
      props?.actSaveSelectedNode(null);
      return;
    }
    // another line can be selected already, keep that one
    const { selectedEdgeID } = store.getState().WorkflowRunner;
    if (selectedEdgeID === edgeID) {
      props?.actSaveSelectedEdge(null);
    }
  }, [selected, edgeID]);

  const onSetSelectedWhenClick = () => {
    props?.actSaveSelectedEdge(edgeID);
  };

  const totalThread = useMemo(() => {
    return (
      selectedCampaign?.numberOfThread || selectedWorkflow?.numberOfThread || 1
    );
  }, [selectedCampaign, selectedWorkflow]);

  const percentage = useMemo(() => {
    return Math.round((numberOfFlowProfile * 100) / totalThread);
  }, [numberOfFlowProfile, totalThread]);

  const onOpenModalQueueData = () => {
    props?.actSetModalQueueOpen(true);
  };

  return (
    <QueueWrapper
      style={style}
      className={selected ? "selected" : ""}
      onClick={onSetSelectedWhenClick}
      onDoubleClick={onOpenModalQueueData}
    >
      <div className="header">
        {conditionLabel && (
          <div className="condition-label" style={{ color: conditionColor }}>
            {conditionLabel}
          </div>
        )}
        <div className="value">{translate("workflow.queue")}</div>
      </div>

      <div className="content">
        <div className="text">
          {numberOfFlowProfile}/{totalThread}{" "}
          <span>{translate("workflow.thread")}</span>
        </div>
        <div className="line">
          <div className="process" style={{ flexBasis: `${percentage}%` }} />
          <div
            className="total"
            style={{ flexBasis: `${100 - percentage}%` }}
          />
        </div>
      </div>
    </QueueWrapper>
  );
};

export default connect(
  (state: RootState, ownProps: { edgeID: string }) => ({
    numberOfFlowProfile:
      threadCountSelector(state).mapEdgeCount[ownProps.edgeID] || 0,
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
    selectedCampaign: state?.Campaign?.selectedCampaign,
  }),
  { actSaveSelectedEdge, actSaveSelectedNode, actSetModalQueueOpen },
)(Queue);
