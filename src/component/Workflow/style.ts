import styled from "styled-components";
import { Panel } from "@xyflow/react";
import { ITheme } from "@/style/theme";
import { glassSurface } from "@/component/GlassButton/style";
import {
  PANEL_SLIDE_EASING,
  PANEL_SLIDE_MS,
} from "./WorkflowAgentPanel/useAgentPanelMotion";

const PageWrapper = styled.div`
  width: 100%;
  height: calc(-10.5rem + 100vh);
  display: flex;
  font-size: 1.6rem;
  position: relative;

  .percentage {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    width: 100%;
    height: 0.3rem;
    display: flex;
    z-index: 3;

    .current {
      background-color: var(--color-success);
      border-radius: 0.5px 0 0 0.5px;
      position: relative;
      transition: all 0.7s ease-in-out;

      .mark {
        position: absolute;
        right: 0rem;
        top: 50%;
        transform: translate(0, -50%);
        width: 1.1rem;
        height: 1.1rem;
        border-radius: 50%;
        cursor: pointer;
      }
    }

    .total {
      background-color: var(--background-success);
      transition: all 0.7s ease-in-out;
      border-radius: 0 0.5px 0.5px 0;
    }
  }

  .editor-splitter {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;

    .canvas-panel {
      display: flex;
      overflow: hidden;
      padding-right: 0;
    }

    .agent-panel {
      position: relative;
      min-width: 0;
      overflow: hidden;
    }

    .agent-panel > .edge {
      display: none;
      position: absolute;
      top: 0;
      left: 0;
      width: 1px;
      height: 100%;
      overflow: visible;
      pointer-events: none;
    }

    .edge-fill {
      fill: ${({ theme }: { theme: ITheme }) => theme?.colorBgPrimary};
    }

    .canvas-tint {
      display: none;
      fill: ${({ theme }: { theme: ITheme }) => theme?.colorBgWorkflow};
    }

    /* the edge bends into the panel: the color of the canvas shows there */
    .edge.inward .canvas-tint {
      display: block;
    }

    /* no line between the canvas and the panel, only on hover or drag */
    & > .ant-splitter-bar > .ant-splitter-bar-dragger {
      &::before {
        background: transparent;
        transition: background 0.2s;
      }

      /* same color as the border of the sidebar. The class is here twice to win over antd */
      &.ant-splitter-bar-dragger:hover::before,
      &.ant-splitter-bar-dragger-active::before {
        background: ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
      }
    }

    &.agent-closed > .ant-splitter-bar,
    &.agent-closed:not(.bending) > .agent-panel > * {
      display: none;
    }

    &.sliding {
      & > .ant-splitter-panel {
        transition: flex-basis ${PANEL_SLIDE_MS}ms ${PANEL_SLIDE_EASING};
      }

      & > .ant-splitter-bar {
        pointer-events: none;
      }
    }

    &.bending {
      overflow: hidden;

      & > .ant-splitter-bar {
        z-index: 1;
        opacity: 0;
      }

      .agent-panel {
        overflow: visible;
      }

      .agent-panel > div {
        width: calc(var(--agent-panel-width) - 2px);
      }

      .agent-panel > .edge {
        display: block;
      }
    }
  }

  .flow {
    flex: 1 1 auto;
    align-self: stretch;
    position: relative;
    overflow: hidden;
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorBgWorkflow};

    .react-flow__controls {
      padding: 0.4rem;
      gap: 0.2rem;
      background-color: ${({ theme }: { theme: ITheme }) =>
        theme?.colorBgPrimary};
      border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
      border-radius: 1rem;
      box-shadow: none;

      .react-flow__controls-button {
        width: 2.4rem;
        height: 2.4rem;
        padding: 0;
        border: none;
        border-radius: 0.8rem;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
        background-color: transparent;
        transition: background-color 0.2s ease-in-out;

        &:hover {
          color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
          background-color: ${({ theme }: { theme: ITheme }) =>
            theme?.colorBorderSubtle};
        }

        svg {
          fill: currentColor;
          max-width: 1.2rem;
          max-height: 1.2rem;
        }
      }
    }
  }
`;

const StatusWrapper = styled.div`
  display: flex;
  flex-direction: column;

  .item {
    display: flex;
    align-items: flex-start;
    font-size: 1.2rem;
    padding: 0.5rem 1rem;

    .label {
      white-space: nowrap;
      display: flex;
      align-items: center;

      .icon {
        border-radius: 0.2rem;
        width: 1rem;
        height: 1rem;
        margin-right: 1rem;
        flex-shrink: 0;
      }
    }

    .value {
      margin-left: 1rem;
      white-space: nowrap;
      font-weight: 600;
    }
  }
`;

const CornerPanel = styled(Panel)`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.8rem;
  margin: 0 1.2rem 1.3rem 0;

  .react-flow__minimap.glass-minimap {
    ${glassSurface};
    position: static;
    margin: 0;
    border-radius: 1rem;
  }

  .corner-buttons {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    transition:
      opacity 0.2s 0.3s,
      visibility 0s 0.3s,
      margin-bottom ${PANEL_SLIDE_MS}ms ${PANEL_SLIDE_EASING};

    &.hidden {
      margin-bottom: -4.4rem;
      opacity: 0;
      visibility: hidden;
      transition:
        opacity 0.2s,
        visibility 0s 0.2s,
        margin-bottom ${PANEL_SLIDE_MS}ms ${PANEL_SLIDE_EASING};
    }
  }

  .log-button-room {
    width: 3.6rem;
    height: 3.6rem;
    flex-shrink: 0;
  }
`;

export { PageWrapper, StatusWrapper, CornerPanel };
