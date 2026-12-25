import { useEffect, useState } from "react";

const TICK_MS = 1000;

export const useElapsedMs = (
  startedAt: number | null | undefined,
  isRunning: boolean,
): number => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isRunning) {
      return;
    }
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [isRunning]);

  if (!startedAt) {
    return 0;
  }

  return Math.max(0, now - startedAt);
};
