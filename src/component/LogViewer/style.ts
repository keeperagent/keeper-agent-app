import styled from "styled-components";
import GlassButton from "@/component/GlassButton";
import {
  collapsedSidebarWidth,
  sidebarMotion,
  sidebarWidth,
} from "@/component/DashboardLayout/style";

interface LogPanelProps {
  isSidebarOpen: boolean;
  isFullScreen: boolean;
}

const LogPanelWrapper = styled.div<LogPanelProps>`
  position: fixed;
  bottom: 0;
  right: 0;
  left: ${(props) =>
    props.isSidebarOpen ? sidebarWidth : collapsedSidebarWidth};
  height: ${(props) => (props.isFullScreen ? "100vh" : "39rem")};
  transition:
    height 0.3s ease,
    left ${sidebarMotion};
  z-index: 999;

  display: flex;
  flex-direction: column;
  background: rgba(12, 12, 12, 0.85);
  backdrop-filter: blur(5px);
  border-top: 1px solid #1e1e1e;
  font-size: 1.3rem;
  color: var(--color-text-secondary);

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

  .log-filter-toggle {
    display: inline-flex;
    align-items: center;
    margin-right: 0.25rem;
  }

  .header-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 4px;
    margin-left: 0.5rem;
    cursor: pointer;

    &:hover {
      background: var(--background-pink);
    }

    &.active {
      background: var(--color-bg-primary);

      svg {
        fill: var(--color-brown);
      }

      &:hover {
        background: var(--background-pink);
      }
    }

    svg {
      height: 1.6rem;
      width: 1.6rem;
      min-width: 1.6rem;
      min-height: 1.6rem;
      fill: var(--color-primary);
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
    visibility 0s 0.3s;

  &.hidden {
    opacity: 0;
    visibility: hidden;
    transition:
      opacity 0.2s,
      visibility 0s 0.2s;
  }

  .icon {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  svg {
    width: 1.6rem;
    height: 1.6rem;
    fill: currentColor;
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
