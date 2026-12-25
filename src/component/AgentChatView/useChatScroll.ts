import { useEffect, useLayoutEffect, useRef, useState } from "react";

// Chat list scrolling, shared by the Agent chat and the Workflow Agent panel:
// loads older messages near the top without moving the view, and follows new
// ones only while at the bottom. Each item needs a data-message-key.

const NEAR_BOTTOM_PX = 80;
// older messages start loading this many screens before the top
const PREFETCH_SCREENS = 1;
const SETTLE_QUIET_MS = 400;
const SETTLE_MAX_MS = 3000;

const getContentTop = (scroller: HTMLElement, element: Element): number =>
  element.getBoundingClientRect().top -
  scroller.getBoundingClientRect().top +
  scroller.scrollTop;

const findMessageElement = (
  scroller: HTMLElement,
  key: string,
): Element | null =>
  scroller.querySelector(`[data-message-key="${CSS.escape(key)}"]`);

type Options = {
  // key of the first rendered message
  firstKey?: string;
  listVersion: unknown;
  hasOlderMessages?: boolean;
  isLoadingOlder?: boolean;
  onLoadOlder?: () => void;
  // false while the view does its first scroll to the bottom
  isPrefetchReady?: () => boolean;
};

const useChatScroll = (options: Options) => {
  const {
    firstKey,
    listVersion,
    hasOlderMessages,
    isLoadingOlder,
    onLoadOlder,
    isPrefetchReady,
  } = options;

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const isAtBottomRef = useRef(true);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [hasNewBelow, setHasNewBelow] = useState(false);
  const lastScrollTopRef = useRef(0);
  // the first message and where it sat, to keep the view still on a prepend
  const anchorRef = useRef<{
    key: string;
    contentTop: number;
    scrollTop: number;
  } | null>(null);
  const isPrependRef = useRef(false);
  // the list is settling after its first messages appeared: keep it pinned
  // to the bottom and don't load older pages yet
  const settleUntilRef = useRef(0);
  const settleStartRef = useRef(0);
  const hadMessagesRef = useRef(false);
  const scrollerSizeRef = useRef({ width: 0, height: 0 });

  const isSettling = () => Date.now() < settleUntilRef.current;

  const canLoadOlder = () =>
    Boolean(hasOlderMessages) &&
    !isLoadingOlder &&
    !isSettling() &&
    (!isPrefetchReady || isPrefetchReady());

  // the first messages appeared (on open, or after the list was cleared)
  useLayoutEffect(() => {
    const hasMessages = Boolean(firstKey);
    if (hasMessages && !hadMessagesRef.current) {
      const now = Date.now();
      settleStartRef.current = now;
      settleUntilRef.current = now + SETTLE_QUIET_MS;
    }
    hadMessagesRef.current = hasMessages;
  }, [firstKey]);

  // re-pin to the bottom when the panel or a message changes size: always
  // for the panel itself, and for messages while the list is settling (later
  // growth is the view's own scroll effect, which keeps its smooth scroll)
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = scroller;
      const previousSize = scrollerSizeRef.current;
      const isScrollerResized =
        clientWidth !== previousSize.width ||
        clientHeight !== previousSize.height;
      scrollerSizeRef.current = { width: clientWidth, height: clientHeight };

      const settling = isSettling();
      if (settling) {
        settleUntilRef.current = Math.min(
          Date.now() + SETTLE_QUIET_MS,
          settleStartRef.current + SETTLE_MAX_MS,
        );
      }
      if (!isAtBottomRef.current || (!settling && !isScrollerResized)) {
        return;
      }
      scroller.scrollTop = scroller.scrollHeight;
      lastScrollTopRef.current = scroller.scrollTop;
    });

    observer.observe(scroller);
    scroller
      .querySelectorAll("[data-message-key]")
      .forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, [listVersion]);

  // older messages were added above
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const anchor = anchorRef.current;
    if (anchor && firstKey && firstKey !== anchor.key) {
      const previousFirst = findMessageElement(scroller, anchor.key);
      if (previousFirst) {
        scroller.scrollTop =
          anchor.scrollTop +
          (getContentTop(scroller, previousFirst) - anchor.contentTop);
        lastScrollTopRef.current = scroller.scrollTop;
        isPrependRef.current = true;
      }
    }

    const firstElement = firstKey
      ? findMessageElement(scroller, firstKey)
      : null;
    anchorRef.current =
      firstKey && firstElement
        ? {
            key: firstKey,
            contentTop: getContentTop(scroller, firstElement),
            scrollTop: scroller.scrollTop,
          }
        : null;

    // too little history to scroll: load more until it fills the view
    if (canLoadOlder() && scroller.scrollHeight <= scroller.clientHeight) {
      onLoadOlder?.();
    }
  }, [firstKey, listVersion, hasOlderMessages, isLoadingOlder]);

  const updateIsAtBottom = (nextIsAtBottom: boolean) => {
    if (nextIsAtBottom !== isAtBottomRef.current) {
      isAtBottomRef.current = nextIsAtBottom;
      setIsAtBottom(nextIsAtBottom);
    }
    if (nextIsAtBottom) {
      setHasNewBelow(false);
    }
  };

  const onScroll = () => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const { scrollTop, scrollHeight, clientHeight } = scroller;
    const distanceToBottom = scrollHeight - scrollTop - clientHeight;
    const isMovingUp = scrollTop < lastScrollTopRef.current - 1;
    lastScrollTopRef.current = scrollTop;
    if (anchorRef.current) {
      anchorRef.current.scrollTop = scrollTop;
    }

    if (distanceToBottom <= NEAR_BOTTOM_PX) {
      updateIsAtBottom(true);
    } else if (isMovingUp) {
      updateIsAtBottom(false);
    }

    if (canLoadOlder() && scrollTop < clientHeight * PREFETCH_SCREENS) {
      onLoadOlder?.();
    }
  };

  const markAtBottom = () => {
    updateIsAtBottom(true);
  };

  // true once after older messages were prepended: the view must not scroll
  const consumePrepend = (): boolean => {
    if (!isPrependRef.current) {
      return false;
    }
    isPrependRef.current = false;
    return true;
  };

  return {
    scrollerRef,
    onScroll,
    isAtBottom,
    isAtBottomRef,
    hasNewBelow,
    setHasNewBelow,
    markAtBottom,
    consumePrepend,
  };
};

export { useChatScroll };
