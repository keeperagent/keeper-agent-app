import SkeletonBar from "@/component/SkeletonBar";
import { Wrapper } from "./style";

const TIME_FRAME_COUNT = 8;
const TOOL_COUNT = 9;
const PRICE_COUNT = 9;
const TIME_COUNT = 5;
const TAB_COUNT = 4;
const ROW_COUNT = 20;
const COLUMN_COUNT = 7;

const FIRST_PRICE = 24;
// fixed prices in % of the chart height, each candle starts where the last one ended
const LIST_PRICE = [
  30, 34, 38, 36, 45, 44, 42, 46, 43, 48, 45, 50, 49, 47, 52, 50, 55, 53, 56,
  54, 51, 53, 57, 55, 58, 60, 57, 59, 56, 54, 48, 50, 53, 57, 54, 52, 53, 51,
  55, 53, 56, 60, 58, 63, 68, 66, 72, 75,
];

const LIST_CANDLE = LIST_PRICE.map((price, index) => {
  const lastPrice = index > 0 ? LIST_PRICE[index - 1] : FIRST_PRICE;
  const change = Math.abs(price - lastPrice);
  const bottom = Math.min(price, lastPrice);
  const wickBottom = bottom - 1 - 2 * Math.abs(Math.sin(index * 2.3));
  const wickTop = bottom + change + 1 + 3 * Math.abs(Math.sin(index * 1.3));

  return {
    bottom,
    height: change,
    wickBottom,
    wickHeight: wickTop - wickBottom,
    volume: 2 + change * 1.2,
  };
});

type IProps = {
  isTradeVisible: boolean;
};

// the same parts and sizes as the Dexscreener page: the chart, and the trades below it
const PriceSkeleton = (props: IProps) => {
  const { isTradeVisible } = props;

  return (
    <Wrapper>
      <div className="chart">
        <div className="toolbar">
          {Array.from({ length: TIME_FRAME_COUNT }, (_item, index) => (
            <SkeletonBar key={index} className="time-frame" />
          ))}
        </div>

        <div className="chart-body">
          <div className="tool-list">
            {Array.from({ length: TOOL_COUNT }, (_item, index) => (
              <SkeletonBar key={index} className="tool" />
            ))}
          </div>

          <div className="plot">
            {LIST_CANDLE.map((candle, index) => (
              <div key={index} className="candle">
                <div
                  className="wick"
                  style={{
                    bottom: `${candle.wickBottom}%`,
                    height: `${candle.wickHeight}%`,
                  }}
                />
                <SkeletonBar
                  className="body"
                  style={{
                    bottom: `${candle.bottom}%`,
                    height: `${candle.height}%`,
                  }}
                />
                <div
                  className="volume"
                  style={{ height: `${candle.volume}%` }}
                />
              </div>
            ))}
          </div>

          <div className="price-list">
            {Array.from({ length: PRICE_COUNT }, (_item, index) => (
              <SkeletonBar key={index} className="price" />
            ))}
          </div>
        </div>

        <div className="time-list">
          {Array.from({ length: TIME_COUNT }, (_item, index) => (
            <SkeletonBar key={index} className="time" />
          ))}
        </div>
      </div>

      {isTradeVisible && (
        <div className="trade">
          <div className="tab-list">
            {Array.from({ length: TAB_COUNT }, (_item, index) => (
              <SkeletonBar key={index} className="tab" />
            ))}
          </div>

          {Array.from({ length: ROW_COUNT }, (_item, rowIndex) => (
            <div key={rowIndex} className="trade-row">
              {Array.from({ length: COLUMN_COUNT }, (_column, columnIndex) => (
                <div key={columnIndex} className="cell">
                  <SkeletonBar className="cell-text" />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </Wrapper>
  );
};

export default PriceSkeleton;
