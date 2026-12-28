import _ from "lodash";
import SkeletonBar from "@/component/SkeletonBar";
import { Wrapper } from "./style";

const CANDLE_COUNT = 40;
const WICK_SIZE = 5;

// fixed shape: the candles go up and down in waves, all sizes are in %
const LIST_CANDLE = _.times(CANDLE_COUNT, (index) => {
  const middle = 50 + 22 * Math.sin(index / 5) + 10 * Math.sin(index / 1.7);
  const height = 7 + 7 * Math.abs(Math.sin(index * 2.3));
  return { bottom: middle - height / 2, height };
});

// a grey price chart, it fills its parent
const CandleSkeleton = () => (
  <Wrapper>
    {LIST_CANDLE.map(({ bottom, height }, index) => (
      <div key={index} className="candle">
        <div
          className="wick"
          style={{
            bottom: `${bottom - WICK_SIZE}%`,
            height: `${height + WICK_SIZE * 2}%`,
          }}
        />
        <SkeletonBar
          className="body"
          style={{ bottom: `${bottom}%`, height: `${height}%` }}
        />
      </div>
    ))}
  </Wrapper>
);

export default CandleSkeleton;
