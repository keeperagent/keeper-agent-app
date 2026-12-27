import { useEffect, useState } from "react";
import Duration from "@/component/StatCards/Duration";

type IProps = {
  startedAt: number;
};

// counts up every second, e.g. "17m 24s". It has its own timer so the table does not render again
const RunningTime = (props: IProps) => {
  const { startedAt } = props;
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return <Duration duration={Math.max(0, now - startedAt)} hasSeconds />;
};

export default RunningTime;
