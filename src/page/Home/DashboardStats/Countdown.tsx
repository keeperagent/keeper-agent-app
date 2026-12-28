import { useEffect, useState } from "react";
import Duration from "@/component/StatCards/Duration";

type IProps = {
  endAt: number;
};

// counts down every second, e.g. "14m 32s". It has its own timer so the cards do not render again
const Countdown = (props: IProps) => {
  const { endAt } = props;
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return <Duration duration={Math.max(0, endAt - now)} hasSeconds />;
};

export default Countdown;
