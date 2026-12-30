import { useLayoutEffect, useRef } from "react";
import { playTint } from "./animation";

// @isLoading: the number grows because wallets are still loading, that is not a gain
export const useChangeTint = <T extends HTMLElement>(
  value: number,
  isLoading: boolean,
) => {
  const elementRef = useRef<T>(null);
  const lastValueRef = useRef(value);
  const wasLoadingRef = useRef(isLoading);

  useLayoutEffect(() => {
    const isRealChange = !isLoading && !wasLoadingRef.current;
    if (isRealChange && lastValueRef.current !== value) {
      playTint(elementRef.current, value > lastValueRef.current);
    }
    lastValueRef.current = value;
    wasLoadingRef.current = isLoading;
  }, [value, isLoading]);

  return elementRef;
};
