import { useState, useEffect } from "react";
import NumberFlow from "@number-flow/react";

type IProps = {
  value: number;
  // Intl number format; default: digit grouping (1,234)
  format?: Intl.NumberFormatOptions;
};

const DEFAULT_FORMAT: Intl.NumberFormatOptions = { useGrouping: true };

const AnimatedNumber = ({ value, format }: IProps) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    setDisplayValue(value);
  }, [value]);

  return (
    <NumberFlow
      value={displayValue}
      format={format || DEFAULT_FORMAT}
      continuous
      isolate
      transformTiming={{ duration: 600, easing: "ease-out" }}
      spinTiming={{ duration: 600, easing: "ease-out" }}
      opacityTiming={{ duration: 300, easing: "ease-out" }}
    />
  );
};

export default AnimatedNumber;
