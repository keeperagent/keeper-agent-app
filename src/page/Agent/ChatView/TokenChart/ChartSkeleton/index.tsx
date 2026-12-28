import { Fragment } from "react";
import { SkeletonWrapper } from "./style";

const TAB_COUNT = 5;
const BOX_COUNT = 3;
const ROW_COUNT = 40;
const LIST_NAME_WIDTH = ["22%", "14%", "28%", "18%", "25%", "16%"];

type IProps = {
  isVisible: boolean;
  isPriceChart: boolean;
};

const ChartSkeleton = (props: IProps) => {
  const { isVisible, isPriceChart } = props;

  return (
    <SkeletonWrapper $isVisible={isVisible}>
      {isPriceChart ? (
        <div className="skeleton-bar skeleton-chart" />
      ) : (
        <Fragment>
          <div className="skeleton-line">
            {Array.from({ length: TAB_COUNT }, (_item, index) => (
              <div key={index} className="skeleton-bar skeleton-tab" />
            ))}
          </div>

          <div className="skeleton-line">
            {Array.from({ length: BOX_COUNT }, (_item, index) => (
              <div key={index} className="skeleton-bar skeleton-box" />
            ))}
          </div>

          <div className="skeleton-bar skeleton-header" />

          {Array.from({ length: ROW_COUNT }, (_item, index) => (
            <div key={index} className="skeleton-line">
              <div className="skeleton-bar skeleton-logo" />
              <div
                className="skeleton-bar"
                style={{
                  width: LIST_NAME_WIDTH[index % LIST_NAME_WIDTH.length],
                }}
              />
              <div className="skeleton-space" />
              <div className="skeleton-bar skeleton-number" />
              <div className="skeleton-bar skeleton-number" />
              <div className="skeleton-bar skeleton-number" />
            </div>
          ))}
        </Fragment>
      )}
    </SkeletonWrapper>
  );
};

export default ChartSkeleton;
