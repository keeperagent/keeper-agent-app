import { useEffect, useRef, useState } from "react";

// the letters need 0.65s to roll in, then there is a moment to read the word
const MIN_PENDING_MS = 900;

// What the Play button shows. "Starting" and "Stopping" stay for a moment,
export const usePlayState = (isRunning: boolean, loading: boolean) => {
  // was it running when the user clicked? null: nothing is pending
  const [wasRunning, setWasRunning] = useState<boolean | null>(null);
  const clickedAtRef = useRef(0);

  useEffect(() => {
    if (loading) {
      clickedAtRef.current = Date.now();
      setWasRunning(isRunning);
      return;
    }

    const passedMs = Date.now() - clickedAtRef.current;
    const timeout = setTimeout(
      () => setWasRunning(null),
      Math.max(0, MIN_PENDING_MS - passedMs),
    );
    return () => {
      clearTimeout(timeout);
    };
  }, [loading]);

  return {
    isPending: loading || wasRunning !== null,
    isShownRunning: wasRunning === null ? isRunning : wasRunning,
  };
};
