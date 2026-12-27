import { memo } from "react";
import { IPreview, IPreviewEdge, IPreviewNode } from "./util";
import { PreviewWrapper } from "./style";

type IProps = {
  preview: IPreview;
  onClick: () => void;
};

const WorkflowPreview = (props: IProps) => {
  const { preview, onClick } = props;

  return (
    <PreviewWrapper onClick={onClick}>
      <svg viewBox={preview.viewBox}>
        {preview.edges.map((edge: IPreviewEdge) => (
          <path
            key={edge.id}
            className={edge.isError ? "edge error" : "edge"}
            d={edge.path}
          />
        ))}

        {preview.nodes.map((node: IPreviewNode) => (
          <rect
            key={node.id}
            x={node.x}
            y={node.y}
            width={node.width}
            height={node.height}
            rx={node.isCircle ? node.width / 2 : node.height * 0.29}
            fill={node.color}
          />
        ))}
      </svg>
    </PreviewWrapper>
  );
};

export default memo(
  WorkflowPreview,
  (previousProps, nextProps) => previousProps.preview === nextProps.preview,
);
