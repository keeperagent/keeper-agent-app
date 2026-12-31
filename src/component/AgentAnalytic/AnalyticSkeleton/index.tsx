import _ from "lodash";
import SkeletonBar from "@/component/SkeletonBar";
import { StatStrip, ChartGrid, ChartBox, HeatLegend } from "../style";
import { SkeletonWrapper } from "./style";

const STAT_COUNT = 6;
const DAY_COUNT = 7;

const ChartTitle = () => (
  <div className="chart-title">
    <SkeletonBar className="bar" />
  </div>
);

const AnalyticSkeleton = () => (
  <SkeletonWrapper>
    <div className="toolbar">
      <SkeletonBar className="period" />
      <SkeletonBar className="updated" />
    </div>

    <StatStrip>
      {_.times(STAT_COUNT, (index) => (
        <div key={index} className="stat-item">
          <div className="stat-value">
            <SkeletonBar className="bar" />
          </div>
          <div className="stat-label">
            <SkeletonBar className="bar" />
          </div>
        </div>
      ))}
    </StatStrip>

    <ChartGrid>
      <ChartBox>
        <ChartTitle />
        <div className="trend">
          <SkeletonBar className="shape" />
        </div>
      </ChartBox>

      <ChartBox>
        <ChartTitle />
        <div className="heatmap">
          <div className="list-day">
            {_.times(DAY_COUNT, (index) => (
              <SkeletonBar key={index} className="day" />
            ))}
          </div>
          <SkeletonBar className="shape" />
        </div>
        <HeatLegend>
          <SkeletonBar className="legend" />
        </HeatLegend>
      </ChartBox>
    </ChartGrid>
  </SkeletonWrapper>
);

export default AnalyticSkeleton;
