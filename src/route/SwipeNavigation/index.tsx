import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { RootState } from "@/redux/store";
import { useLeaveGuard } from "@/component/BeforeRouteChangeBlocker/useLeaveGuard";
import { createLiquidEdge } from "@/service/liquidEdge";
import { createSwipeDetector } from "./swipeDetector";
import { LiquidEdge } from "./style";

const SWIPE_DISTANCE = 250; // px of sideways scrolling before the page changes
const GESTURE_END_MS = 200; // no scroll for this long: the fingers are done
const REPEAT_BLOCK_MS = 500; // a second page change the same way needs this gap
const ACCENT_GRADIENT_ID = "swipe-edge-accent";
const SHOW_DISTANCE = 15; // px, the edge starts to move
const LEAVE_DELAY_MS = 90; // the edge pops first, a heavy page would freeze it

// sideways movement means something else here: the workflow canvas pans, the terminal
const OWN_SWIPE_AREA = ".react-flow, .xterm";
// login, lock and logout screens: there is nothing to swipe to
const NO_SWIPE_PAGES = ["/", "/master-password", "/logout"];
// an open popup, leaving the page would lose what is typed in it
const OPEN_POPUP = ".ant-modal-wrap, .ant-drawer-open";

const canScrollSideways = (element: Element): boolean => {
  if (element.scrollWidth <= element.clientWidth) {
    return false;
  }
  const { overflowX } = window.getComputedStyle(element);
  return overflowX === "auto" || overflowX === "scroll";
};

const isSwipeBlocked = (target: EventTarget | null): boolean => {
  // a closed modal stays in the page, but it has no size
  const isPopupOpen = Array.from(document.querySelectorAll(OPEN_POPUP)).some(
    (popup) => popup.getClientRects().length > 0,
  );
  if (isPopupOpen || !(target instanceof Element)) {
    return true;
  }
  if (target.closest(OWN_SWIPE_AREA)) {
    return true;
  }
  // virtual tables scroll sideways by themselves, so look for their own scrollbar
  const table = target.closest(".ant-table");
  if (table?.querySelector(".ant-table-tbody-virtual-scrollbar-horizontal")) {
    return true;
  }

  let element: Element | null = target;
  while (element) {
    if (canScrollSideways(element)) {
      return true;
    }
    element = element.parentElement;
  }
  return false;
};

const canNavigate = (isBack: boolean): boolean => {
  const { navigation } = window as any;
  if (!navigation) {
    return true;
  }
  return isBack ? navigation.canGoBack : navigation.canGoForward;
};

// Two-finger swipe on a Mac trackpad goes back and forward, like in a browser.
const SwipeNavigation = () => {
  const isFullScreen = useSelector((state: RootState) =>
    Boolean(state?.WorkflowRunner?.isFullScreen),
  );
  const isLightMode = useSelector((state: RootState) =>
    Boolean(state?.Layout?.isLightMode),
  );
  const { pathname } = useLocation();
  const isNoSwipePage = NO_SWIPE_PAGES.includes(pathname);
  const edgeRef = useRef<SVGSVGElement>(null);
  // asks to save an unsaved workflow first, like the Back button of the editor
  const leavePage = useLeaveGuard();
  // the listener is added once, so it reads the newest values from here
  const latestRef = useRef({ isFullScreen, isNoSwipePage, leavePage });
  latestRef.current = { isFullScreen, isNoSwipePage, leavePage };

  useEffect(() => {
    if (!edgeRef.current || !navigator.userAgent.includes("Mac")) {
      return undefined;
    }
    const liquidEdge = createLiquidEdge(edgeRef.current);
    const swipeDetector = createSwipeDetector();

    let distanceX = 0;
    let distanceY = 0;
    // one gesture changes at most one page, the scroll goes on after the fingers lift
    let isGestureUsed = false;
    let isGestureStarted = false;
    // times come from the events, a timer is wrong when a heavy page freezes the app
    let lastEventTime = 0;
    let gestureStartTime = 0;
    let lastLeaveTime = -REPEAT_BLOCK_MS;
    let wasBack = false;
    let gestureEndTimeout: ReturnType<typeof setTimeout>;
    let leaveTimeout: ReturnType<typeof setTimeout>;

    const startNewGesture = () => {
      distanceX = 0;
      distanceY = 0;
      isGestureUsed = false;
      isGestureStarted = false;
    };

    const onWheel = (event: WheelEvent) => {
      clearTimeout(gestureEndTimeout);
      gestureEndTimeout = setTimeout(() => {
        if (!isGestureUsed) {
          liquidEdge.release();
        }
      }, GESTURE_END_MS);

      if (event.timeStamp - lastEventTime > GESTURE_END_MS) {
        startNewGesture();
        swipeDetector.reset();
      }
      lastEventTime = event.timeStamp;

      const isNewSwipe = swipeDetector.isNewSwipe(event);
      if (isGestureUsed && !isNewSwipe) {
        return;
      }
      if (isGestureUsed) {
        startNewGesture();
      }
      // checked once per gesture, a normal scroll sends many events
      if (!isGestureStarted) {
        isGestureStarted = true;
        gestureStartTime = event.timeStamp;
        // only the editor's own buttons leave fullscreen, another page would have no sidebar
        const { isFullScreen, isNoSwipePage } = latestRef.current;
        if (isFullScreen || isNoSwipePage || isSwipeBlocked(event.target)) {
          isGestureUsed = true;
          return;
        }
      }
      // ctrlKey is a pinch to zoom, shiftKey makes a mouse wheel scroll sideways
      if (event.ctrlKey || event.shiftKey) {
        isGestureUsed = true;
        liquidEdge.release();
        return;
      }

      // a sideways swipe while an up or down scroll is still coasting
      const isSidewaysEvent =
        Math.abs(event.deltaX) > Math.abs(event.deltaY) * 2;
      if (isSidewaysEvent && distanceY > Math.abs(distanceX)) {
        distanceX = 0;
        distanceY = 0;
      }
      distanceX += event.deltaX;
      distanceY += Math.abs(event.deltaY);
      // a slightly diagonal scroll must not count
      const isSideways = Math.abs(distanceX) > distanceY * 2;
      // fingers moving right give a negative distance
      const isBack = distanceX < 0;
      const distance = Math.abs(distanceX);
      if (distance < SHOW_DISTANCE || !isSideways || !canNavigate(isBack)) {
        liquidEdge.release();
        return;
      }

      const progress = Math.min(distance / SWIPE_DISTANCE, 1);
      liquidEdge.pull(isBack ? "left" : "right", progress, event.clientY);
      if (progress < 1) {
        return;
      }

      isGestureUsed = true;
      // the scroll left over from the last swipe must not change the page again
      const isRepeat =
        isBack === wasBack &&
        gestureStartTime - lastLeaveTime < REPEAT_BLOCK_MS;
      if (isRepeat) {
        liquidEdge.release();
        return;
      }
      lastLeaveTime = event.timeStamp;
      wasBack = isBack;
      liquidEdge.pop();
      leaveTimeout = setTimeout(() => {
        latestRef.current.leavePage(() => {
          if (isBack) {
            window.history.back();
          } else {
            window.history.forward();
          }
        });
      }, LEAVE_DELAY_MS);
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      clearTimeout(gestureEndTimeout);
      clearTimeout(leaveTimeout);
      liquidEdge.stop();
      window.removeEventListener("wheel", onWheel);
    };
  }, []);

  return (
    <LiquidEdge
      ref={edgeRef}
      className={isLightMode ? "on-light" : ""}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={ACCENT_GRADIENT_ID}
          gradientUnits="userSpaceOnUse"
          x1="0"
          x2="46"
        >
          <stop className="accent-edge" offset="0" />
          <stop className="accent-tip" offset="1" />
        </linearGradient>
      </defs>
      <path className="gel base" />
      <path className="gel accent" fill={`url(#${ACCENT_GRADIENT_ID})`} />
      <path className="arrow" />
    </LiquidEdge>
  );
};

export default SwipeNavigation;
