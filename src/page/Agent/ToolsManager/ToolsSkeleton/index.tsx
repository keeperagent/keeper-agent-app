import _ from "lodash";
import SkeletonBar from "@/component/SkeletonBar";
import { SkeletonWrapper, ToolWrapper } from "./style";

const GROUPS = [
  { titleWidth: "16rem", toolCount: 2 },
  { titleWidth: "20rem", toolCount: 4 },
  { titleWidth: "12rem", toolCount: 6 },
];

// the Tools tab, while its code loads
const ToolsSkeleton = () => (
  <SkeletonWrapper>
    {GROUPS.map((group) => (
      <div key={group.titleWidth} className="group">
        <div className="group-header">
          <SkeletonBar style={{ width: group.titleWidth }} />
        </div>

        <div className="group-items">
          {_.times(group.toolCount, (index) => (
            <ToolWrapper key={index} as="div" $isLocked>
              <div className="tool-info">
                <SkeletonBar className="name" />
                <SkeletonBar className="description" />
              </div>
              <SkeletonBar className="switch" />
            </ToolWrapper>
          ))}
        </div>
      </div>
    ))}
  </SkeletonWrapper>
);

export default ToolsSkeleton;
