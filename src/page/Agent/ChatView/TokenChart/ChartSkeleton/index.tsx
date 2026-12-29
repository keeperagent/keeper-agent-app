import { Fragment } from "react";
import SkeletonBar from "@/component/SkeletonBar";
import PriceSkeleton from "./PriceSkeleton";
import { SkeletonWrapper } from "./style";

const TAB_COUNT = 5;
const BOX_COUNT = 3;
const ROW_COUNT = 40;
const LIST_NAME_WIDTH = ["22%", "14%", "28%", "18%", "25%", "16%"];

type IProps = {
  isVisible: boolean;
  isPriceChart: boolean;
  isTradeVisible: boolean;
};

const ChartSkeleton = (props: IProps) => {
  const { isVisible, isPriceChart, isTradeVisible } = props;

  return (
    <SkeletonWrapper $isVisible={isVisible} $hasPadding={!isPriceChart}>
      {isPriceChart ? (
        <PriceSkeleton isTradeVisible={isTradeVisible} />
      ) : (
        <Fragment>
          <div className="skeleton-line">
            {Array.from({ length: TAB_COUNT }, (_item, index) => (
              <SkeletonBar key={index} className="skeleton-tab" />
            ))}
          </div>

          <div className="skeleton-line">
            {Array.from({ length: BOX_COUNT }, (_item, index) => (
              <SkeletonBar key={index} className="skeleton-box" />
            ))}
          </div>

          <SkeletonBar className="skeleton-header" />

          {Array.from({ length: ROW_COUNT }, (_item, index) => (
            <div key={index} className="skeleton-line">
              <SkeletonBar className="skeleton-logo" />
              <SkeletonBar
                style={{
                  width: LIST_NAME_WIDTH[index % LIST_NAME_WIDTH.length],
                }}
              />
              <div className="skeleton-space" />
              <SkeletonBar className="skeleton-number" />
              <SkeletonBar className="skeleton-number" />
              <SkeletonBar className="skeleton-number" />
            </div>
          ))}
        </Fragment>
      )}
    </SkeletonWrapper>
  );
};

export default ChartSkeleton;
