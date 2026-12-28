import { Fragment } from "react";
import _ from "lodash";
import CandleSkeleton from "@/component/CandleSkeleton";
import SkeletonBar from "@/component/SkeletonBar";

const STAT_COUNT = 4; // bought, sold, holding, trades

// uses the class names of the real parts, so it has the same layout
const ReplaySkeleton = () => (
  <Fragment>
    <div className="chart-container">
      <CandleSkeleton />
    </div>

    <div className="controls">
      <SkeletonBar className="play-skeleton" />
      <SkeletonBar className="scrubber" />
    </div>

    <div className="stats-grid">
      {_.times(STAT_COUNT, (index) => (
        <div key={index} className="stat">
          <SkeletonBar className="label-skeleton" />
          <SkeletonBar className="value-skeleton" />
        </div>
      ))}
    </div>
  </Fragment>
);

export default ReplaySkeleton;
