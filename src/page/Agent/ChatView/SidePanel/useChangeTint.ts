import { useLayoutEffect, useRef } from "react";
import { playTint } from "./animation";

export const useChangeTint = <T extends HTMLElement>(value: number) => {
  const elementRef = useRef<T>(null);
  const lastValueRef = useRef(value);

  useLayoutEffect(() => {
    if (lastValueRef.current === value) {
      return;
    }
    playTint(elementRef.current, value > lastValueRef.current);
    lastValueRef.current = value;
  }, [value]);

  return elementRef;
};
