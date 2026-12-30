import { useEffect, useRef, useState } from "react";

export const useHasLoaded = (loading: boolean): boolean => {
  const [hasLoaded, setHasLoaded] = useState(false);
  const wasLoadingRef = useRef(false);

  useEffect(() => {
    if (wasLoadingRef.current && !loading) {
      setHasLoaded(true);
    }
    wasLoadingRef.current = loading;
  }, [loading]);

  return hasLoaded;
};
