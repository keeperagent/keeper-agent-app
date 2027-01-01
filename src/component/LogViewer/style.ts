import styled, { keyframes } from "styled-components";
import GlassButton from "@/component/GlassButton";
import {
  collapsedSidebarWidth,
  sidebarMotion,
  sidebarWidth,
} from "@/component/DashboardLayout/style";
import {
  PANEL_SLIDE_EASING,
  PANEL_SLIDE_MS,
} from "@/component/Workflow/WorkflowAgentPanel/useAgentPanelMotion";

interface LogPanelProps {
  isSidebarOpen: boolean;
  isFullScreen: boolean;
}

const slideUp = keyframes`
  from {
    transform: translateY(100%);
  }
`;

const slideDown = keyframes`
  to {
    transform: translateY(100%);
  }
`;

const LogPanelWrapper = styled.div<LogPanelProps>`
  position: fixed;
  bottom: 0;
  right: 0;
  left: ${(props) =>
    props.isSidebarOpen ? sidebarWidth : collapsedSidebarWidth};
  height: ${(props) => (props.isFullScreen ? "100vh" : "39rem")};
  transition:
    height ${PANEL_SLIDE_MS}ms ${PANEL_SLIDE_EASING},
    left ${sidebarMotion};
  z-index: 999;

  display: flex;
  flex-direction: column;
  background: rgba(12, 12, 12, 0.85);
  backdrop-filter: blur(5px);
  border-top: 1px solid #1e1e1e;
  font-size: 1.3rem;
  color: var(--color-text-secondary);
  animation: ${slideUp} ${PANEL_SLIDE_MS}ms ${PANEL_SLIDE_EASING};

  &.closing {
    animation: ${slideDown} ${PANEL_SLIDE_MS}ms ${PANEL_SLIDE_EASING} forwards;
    pointer-events: none;
  }

  @media (prefers-reduced-motion: reduce) {
    &,
    &.closing {
      animation: none;
      transition: none;
    }
  }

  .edge {
    display: none;
    position: absolute;
    top: -1px;
    left: 0;
    width: 100%;
    height: 1px;
    overflow: visible;
    pointer-events: none;
  }

  .edge-fill {
    fill: rgba(12, 12, 12, 0.85);
  }

  .edge-line {
    fill: none;
    stroke: #1e1e1e;
  }

  // the waving line takes the place of the straight border
  &.bending {
    border-top-color: transparent;

    .edge {
      display: block;
    }
  }

  .log-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 3.5rem;
    padding: 0.5rem 1.7rem;
    background: rgba(17, 17, 17, 0.95);
    border-bottom: 1px solid #1e1e1e;
    overflow: hidden;
  }

  .log-title {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.1rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    color: var(--color-brown);
    text-transform: uppercase;
  }

  .log-header-actions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .log-header-actions button {
    margin-left: 0.5rem;
    color: rgb(150, 150, 150);
    background-color: rgba(255, 255, 255, 0.07);

    &:hover {
      color: rgb(255, 255, 255);
      background-color: rgba(80, 80, 80, 0.5);
    }

    &.active {
      color: var(--color-brown);
    }
  }

  .terminal-wrapper {
    position: relative;
    flex: 1;
    overflow: hidden;
    min-height: 0;
    padding: 0.5rem 0;

    .terminal-container {
      width: 100%;
      height: 100%;

      .xterm {
        height: 100%;
      }

      .xterm-viewport {
        background: transparent !important;
      }
    }
  }
`;

// the ">" moves right and comes back
const nudgeChevron = keyframes`
  50% {
    transform: translateX(2px);
  }
`;

const blinkCursor = keyframes`
  50% {
    opacity: 0;
  }
`;

const LogToggleButtonWrapper = styled(GlassButton)`
  position: fixed;
  right: 1.2rem;
  bottom: 1.3rem;
  z-index: 1000;
  width: 3.6rem;
  height: 3.6rem;
  padding: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;

  transition:
    opacity 0.2s 0.3s,
    visibility 0s 0.3s,
    transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active {
    transform: scale(0.92);
  }

  &.hidden {
    opacity: 0;
    visibility: hidden;
    transition:
      opacity 0.2s,
      visibility 0s 0.2s;
  }

  // both icons sit in the same cell, on top of each other
  .icon {
    display: grid;
    place-items: center;
  }

  svg {
    grid-area: 1 / 1;
    width: 1.6rem;
    height: 1.6rem;
    fill: currentColor;
    transition:
      opacity 0.2s,
      transform 0.2s;
  }

  .close-icon,
  &.is-pressed .open-icon {
    opacity: 0;
    transform: rotate(-90deg) scale(0.6);
  }

  &.is-pressed .close-icon {
    opacity: 1;
    transform: none;
  }

  &:hover:not(.is-pressed) {
    .terminal-chevron {
      animation: ${nudgeChevron} 0.6s ease-in-out;
    }

    .terminal-cursor {
      animation: ${blinkCursor} 0.3s step-end 2;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    &,
    svg {
      transition-property: opacity, visibility;
    }

    &:active {
      transform: none;
    }

    &:hover:not(.is-pressed) .terminal-chevron,
    &:hover:not(.is-pressed) .terminal-cursor {
      animation: none;
    }
  }
`;

const SearchBarWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 1.2rem;
  background: #161616;
  border-bottom: 1px solid #1e1e1e;
  flex-shrink: 0;

  .search-input {
    flex: 1;
    max-width: 35rem;
    background: transparent;
    border: none;
    border-bottom: none;
    outline: none;
    color: var(--color-text-secondary);
    font-size: 1.2rem;
    padding: 0.2rem 0.4rem;

    &::placeholder {
      color: var(--color-text-secondary);
    }

    &:focus {
      border-color: transparent;
    }
  }

  .search-count {
    flex-shrink: 0;
    font-size: 1.1rem;
    color: var(--color-text-secondary);
    padding: 0 0.4rem;
  }

  .search-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: 1px solid var(--color-gray);
    color: var(--color-text-secondary);
    font-size: 1.3rem;
    width: 1.7rem;
    height: 1.7rem;
    margin-left: 0.4rem;
    cursor: pointer;
    border-radius: 50%;

    &:hover {
      background: var(--color-bg-primary);
      color: var(--color-text-primary);
      border-color: var(--color-gray);
    }
  }
`;

export { LogPanelWrapper, LogToggleButtonWrapper, SearchBarWrapper };
