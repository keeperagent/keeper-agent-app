import type { Viewport } from "@xyflow/react";
import type { AlignmentLines } from "../util";
import { AlignmentGuidesWrapper } from "./style";

type AlignmentGuidesProps = {
  lines: AlignmentLines;
  viewport: Viewport;
};

const AlignmentGuides = (props: AlignmentGuidesProps) => {
  const { lines, viewport } = props;

  return (
    <AlignmentGuidesWrapper>
      {lines.vertical !== null && (
        <div
          className="guide vertical"
          style={{ left: lines.vertical * viewport.zoom + viewport.x }}
        />
      )}

      {lines.horizontal !== null && (
        <div
          className="guide horizontal"
          style={{ top: lines.horizontal * viewport.zoom + viewport.y }}
        />
      )}
    </AlignmentGuidesWrapper>
  );
};

export default AlignmentGuides;
