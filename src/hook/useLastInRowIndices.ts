import { useCallback, useLayoutEffect, useRef, useState } from "react";

const useLastInRowIndices = <T extends HTMLElement>(
  itemCount: number,
): [
  React.RefObject<T>,
  (index: number) => (element: HTMLElement | null) => void,
  Set<number>,
] => {
  const containerRef = useRef<T>(null);
  const cardElementsRef = useRef<Map<number, HTMLElement>>(new Map());
  const [lastInRowIndices, setLastInRowIndices] = useState<Set<number>>(
    new Set(),
  );

  const registerCardRef = useCallback(
    (index: number) => (element: HTMLElement | null) => {
      if (element) {
        cardElementsRef.current.set(index, element);
      } else {
        cardElementsRef.current.delete(index);
      }
    },
    [],
  );

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const computeLastInRowIndices = () => {
      const indices = new Set<number>();
      for (let index = 0; index < itemCount - 1; index++) {
        const current = cardElementsRef.current.get(index);
        const next = cardElementsRef.current.get(index + 1);
        if (current && next && next.offsetTop > current.offsetTop) {
          indices.add(index);
        }
      }
      setLastInRowIndices(indices);
    };

    computeLastInRowIndices();
    const resizeObserver = new ResizeObserver(computeLastInRowIndices);
    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [itemCount]);

  return [containerRef, registerCardRef, lastInRowIndices];
};

export { useLastInRowIndices };
