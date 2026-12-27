import { Fragment } from "react";
import { AnimatedNumber } from "@/component";

const getDurationParts = (duration: number) => {
  const minutes = Math.floor(duration / 60_000);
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
};

// short duration with animated numbers, e.g. "2h 15m"
const Duration = (props: IProps) => {
  const { duration } = props;

  if (duration < 60_000) {
    return <Fragment>&lt;1m</Fragment>;
  }

  return (
    <span>
      {getDurationParts(duration).map((part, index) => (
        <Fragment key={part.unit}>
          {index > 0 && " "}
          <AnimatedNumber value={part.value} />
          {part.unit}
        </Fragment>
      ))}
    </span>
  );
};

export default Duration;
