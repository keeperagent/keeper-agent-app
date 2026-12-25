import { Fragment } from "react";
import AnimatedNumber from "@/component/AnimatedNumber";

// The time a tool call took, with rolling digits, in the same format as
// formatDuration:
// - less than 10 seconds: "9.2s"
// - less than 1 minute: "26s"
// - 1 minute or more: "1m 05s"

type IProps = {
  ms: number;
  wholeSeconds?: boolean;
};

const ONE_DECIMAL: Intl.NumberFormatOptions = {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
};
const WHOLE: Intl.NumberFormatOptions = { maximumFractionDigits: 0 };
const TWO_DIGITS: Intl.NumberFormatOptions = {
  minimumIntegerDigits: 2,
  maximumFractionDigits: 0,
};

const AnimatedDuration = ({ ms, wholeSeconds }: IProps) => {
  const totalSeconds = Math.max(0, ms) / 1000;

  if (totalSeconds < 60) {
    const roundsToZero = totalSeconds < 0.05;
    if (wholeSeconds || totalSeconds >= 10 || roundsToZero) {
      const seconds = wholeSeconds
        ? Math.floor(totalSeconds)
        : Math.round(totalSeconds);
      return (
        <Fragment>
          <AnimatedNumber value={seconds} format={WHOLE} />s
        </Fragment>
      );
    }
    return (
      <Fragment>
        <AnimatedNumber value={totalSeconds} format={ONE_DECIMAL} />s
      </Fragment>
    );
  }

  const roundedSeconds = wholeSeconds
    ? Math.floor(totalSeconds)
    : Math.round(totalSeconds);
  const minutes = Math.floor(roundedSeconds / 60);
  const seconds = roundedSeconds % 60;

  return (
    <Fragment>
      <AnimatedNumber value={minutes} format={WHOLE} />m{" "}
      <AnimatedNumber value={seconds} format={TWO_DIGITS} />s
    </Fragment>
  );
};

export default AnimatedDuration;
