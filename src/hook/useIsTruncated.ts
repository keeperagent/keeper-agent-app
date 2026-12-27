import { useLayoutEffect, useRef, useState } from "react";

const useIsTruncated = <T extends HTMLElement>(
  deps: unknown[] = [],
): [React.RefObject<T>, boolean] => {
  const ref = useRef<T>(null);
  const [isTruncated, setIsTruncated] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    setIsTruncated(
      element.scrollWidth > element.clientWidth ||
        element.scrollHeight > element.clientHeight + 1,
    );
  }, deps);

  return [ref, isTruncated];
};

export { useIsTruncated };
