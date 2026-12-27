import { Fragment } from "react";
import { AnimatedNumber } from "@/component";

type IDurationPart = {
  value: number;
  unit: string;
  format?: Intl.NumberFormatOptions;
};

// "04s" and not "4s" after the minutes, so the text keeps its width
const TWO_DIGITS: Intl.NumberFormatOptions = { minimumIntegerDigits: 2 };

const getDurationParts = (
  duration: number,
  hasSeconds?: boolean,
): IDurationPart[] => {
  const minutes = Math.floor(duration / 60_000);
  const seconds = Math.floor(duration / 1000) % 60;
  if (hasSeconds && minutes < 1) {
    return [{ value: seconds, unit: "s" }];
  }
  if (hasSeconds && minutes < 60) {
    return [
      { value: minutes, unit: "m" },
      { value: seconds, unit: "s", format: TWO_DIGITS },
    ];
  }
  if (minutes < 60) {
    return [{ value: minutes, unit: "m" }];
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return [
      { value: hours, unit: "h" },
      { value: minutes % 60, unit: "m" },
    ];
  }
  return [{ value: Math.floor(hours / 24), unit: "d" }];
};

type IProps = {
  duration: number;
  hasSeconds?: boolean; // "17m 24s" when it is under 1 hour
};

// short duration with animated numbers, e.g. "2h 15m"
const Duration = (props: IProps) => {
  const { duration, hasSeconds } = props;

  if (duration < 60_000 && !hasSeconds) {
    return <Fragment>&lt;1m</Fragment>;
  }

  return (
    <span>
      {getDurationParts(duration, hasSeconds).map((part, index) => (
        <Fragment key={part.unit}>
          {index > 0 && " "}
          <AnimatedNumber value={part.value} format={part.format} />
          {part.unit}
        </Fragment>
      ))}
    </span>
  );
};

export default Duration;
