import { MouseEvent, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ToggleDarkModeWrapper } from "./style";
import { RootState } from "@/redux/store";
import { connect } from "react-redux";
import { actToggleLightMode } from "@/redux/layout";
import {
  prepareDitherDissolve,
  runDitherDissolve,
} from "./reveal/ditherDissolve";

const TOGGLE_ANIMATION_MS = 300;

const ThemeSwitch = (props: any) => {
  const { isLightMode } = props;

  const [toggleIsLightMode, setToggleIsLightMode] = useState(isLightMode);
  const pendingTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    setToggleIsLightMode(isLightMode);
  }, [isLightMode]);

  useEffect(() => {
    prepareDitherDissolve();
    return () => {
      if (pendingTimeoutRef.current !== null) {
        window.clearTimeout(pendingTimeoutRef.current);
      }
    };
  }, []);

  const switchDarkLightMode = (event: MouseEvent<HTMLDivElement>) => {
    if (pendingTimeoutRef.current !== null) {
      return;
    }
    const nextIsLightMode = !isLightMode;

    const applyTheme = () => {
      flushSync(() => {
        props?.actToggleLightMode(nextIsLightMode);
      });
    };

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (
      typeof document.startViewTransition !== "function" ||
      prefersReducedMotion
    ) {
      applyTheme();
      return;
    }

    const toggleRect = event.currentTarget.getBoundingClientRect();
    setToggleIsLightMode(nextIsLightMode);
    pendingTimeoutRef.current = window.setTimeout(() => {
      pendingTimeoutRef.current = null;
      runDitherDissolve({
        originX: toggleRect.left + toggleRect.width / 2,
        originY: toggleRect.top + toggleRect.height / 2,
        nextIsLightMode,
        applyTheme,
      });
    }, TOGGLE_ANIMATION_MS);
  };

  return (
    <ToggleDarkModeWrapper onClick={switchDarkLightMode}>
      <div className={toggleIsLightMode ? "night day" : "night"}>
        <div className={toggleIsLightMode ? "moon sun" : "moon"}></div>
      </div>
    </ToggleDarkModeWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    isLightMode: state.Layout.isLightMode,
  }),
  { actToggleLightMode },
)(ThemeSwitch);
