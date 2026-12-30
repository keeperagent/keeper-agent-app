import { useEffect, useRef, useState } from "react";
import { getIconStyle, playMark, playUnmark, stopAnimation } from "./animation";

export const useBookMarkAnimation = <ElementType extends HTMLElement>(
  isMarked: boolean,
) => {
  const elementRef = useRef<ElementType>(null);
  const lastMarkedRef = useRef(isMarked);
  const [firstIconStyle] = useState(() => getIconStyle(isMarked));

  useEffect(() => {
    const element = elementRef.current;
    if (!element || lastMarkedRef.current === isMarked) {
      return;
    }

    lastMarkedRef.current = isMarked;
    const playIcon = isMarked ? playMark : playUnmark;
    playIcon(element);
  }, [isMarked]);

  useEffect(() => {
    const element = elementRef.current;
    return () => {
      if (element) {
        stopAnimation(element);
      }
    };
  }, []);

  return { elementRef, firstIconStyle };
};
