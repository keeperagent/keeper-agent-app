import { useEffect, useRef } from "react";
import { connect } from "react-redux";
import { Handle, Position } from "@xyflow/react";
import {
  actSaveSelectedNode,
  actSaveSelectedEdge,
  actSetModalOpen,
  actSetSelectedWorkflowType,
} from "@/redux/workflowRunner";
import { NODE_TYPE } from "@/electron/constant";
import useConnectClassName from "../useConnectClassName";
import { Wrapper } from "./style";

type IProps = {
  id: string;
  selected?: boolean;
  actSaveSelectedNode: (nodeID: string | null) => void;
  actSaveSelectedEdge: (edgeID: string | null) => void;
  actSetModalOpen: (isOpen: boolean) => void;
  actSetSelectedWorkflowType: (workflowType: string | null) => void;
};

const EndNode = (props: IProps) => {
  const { id, selected } = props;
  const previousSelected = useRef(selected);
  const connectClassName = useConnectClassName(id);

  useEffect(() => {
    if (previousSelected.current === selected) {
      return;
    }
    previousSelected.current = selected;
    if (!selected) {
      return;
    }
    props.actSaveSelectedNode(id);
    props.actSetSelectedWorkflowType(NODE_TYPE.END_NODE);
    props.actSaveSelectedEdge(null);
  }, [selected, id]);

  const onOpenOutputsConfig = () => {
    props.actSaveSelectedNode(id);
    props.actSaveSelectedEdge(null);
    props.actSetSelectedWorkflowType(NODE_TYPE.END_NODE);
    props.actSetModalOpen(true);
  };

  return (
    <Wrapper className={connectClassName} onDoubleClick={onOpenOutputsConfig}>
      <div className="text">End</div>
      <div className="handle-area">
        <Handle
          className="node-handle"
          position={Position.Left}
          type="target"
          isConnectableStart={false}
        />
      </div>
    </Wrapper>
  );
};

export default connect(null, {
  actSaveSelectedNode,
  actSaveSelectedEdge,
  actSetModalOpen,
  actSetSelectedWorkflowType,
})(EndNode);
