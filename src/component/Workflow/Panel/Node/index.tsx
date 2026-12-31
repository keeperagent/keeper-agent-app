import { useRef, useState, useEffect } from "react";
import { connect } from "react-redux";
import { Tooltip } from "antd";
import { RootState } from "@/redux/store";
import { DragIcon, BookMarkIcon } from "@/component/Icon";
import { INodeData } from "@/types/interface";
import { IPreference } from "@/electron/type";
import { useUpdatePreference, useTranslation } from "@/hook";
import { INode } from "../common";
import { NodeWrapper } from "./style";

type INodeProps = {
  node: INode;
  onDragStart?: (event: React.DragEvent, nodeData: INodeData) => void;
  draggable?: boolean;
  isActive?: boolean;
  preference: IPreference | null;
  isSelected?: boolean;
  showBookMark?: boolean;
  disableScroll?: boolean;
};

let previouSelected: any = null;

const Node = (props: INodeProps) => {
  const { translate } = useTranslation();
  const {
    node,
    onDragStart,
    draggable,
    isActive,
    preference,
    isSelected,
    showBookMark,
    disableScroll,
  } = props;
  const { icon: Icon, version } = node;
  const { updatePreference } = useUpdatePreference();
  const elementRef = useRef<HTMLDivElement>(null);
  const [isHeld, setIsHeld] = useState(false);

  useEffect(() => {
    if (isSelected !== previouSelected) {
      previouSelected = isSelected;
    }

    if (isSelected && !disableScroll) {
      elementRef?.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [isSelected, disableScroll]);

  // sends only the changed setting: sending all of them restarts the MCP server
  const onBookMark = async () => {
    if (!isActive) {
      await updatePreference({
        nodeBlackList: preference?.nodeBlackList?.filter(
          (workflowType: string) => workflowType !== node?.config?.workflowType,
        ),
      });
    } else {
      await updatePreference({
        nodeBlackList: [
          ...(preference?.nodeBlackList || []),
          node?.config?.workflowType!,
        ],
      });
    }
  };

  return (
    <NodeWrapper
      onDragStart={(event) => {
        onDragStart &&
          onDragStart(event, {
            type: node?.type,
            config: node?.config,
            version: version,
          });
        setTimeout(() => setIsHeld(true), 0);
      }}
      onDragEnd={() => setIsHeld(false)}
      draggable={draggable}
      className={`${isSelected ? "selected" : ""} ${isHeld ? "held" : ""}`}
      style={{ cursor: draggable ? "grab" : "" }}
      ref={elementRef}
    >
      <div className="icon">{Icon}</div>
      <div className="name">{node?.config?.name}</div>

      {draggable && (
        <div className="drag">
          <DragIcon />
        </div>
      )}

      {showBookMark && (
        <Tooltip
          title={
            isActive ? translate("select.unSelect") : translate("select.select")
          }
        >
          <div className="bookmark" onClick={onBookMark}>
            <BookMarkIcon isActive={isActive} />
          </div>
        </Tooltip>
      )}
    </NodeWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    preference: state?.Preference?.preference,
  }),
  {},
)(Node);
