import styled from "styled-components";

export const LiquidEdge = styled.svg`
  position: fixed;
  top: 0;
  left: 0;
  width: 14rem;
  height: 100vh;
  z-index: 2000;
  visibility: hidden;
  pointer-events: none;
  color: #ffffff;

  &.visible {
    visibility: visible;
  }

  &.right {
    left: auto;
    right: 0;
    transform: scaleX(-1);
  }

  .base {
    fill: rgba(58, 58, 68, 0.85);
    stroke: rgba(255, 255, 255, 0.12);
  }

  .accent {
    stroke: rgba(255, 255, 255, 0.22);
  }

  .accent-edge {
    stop-color: rgb(62, 64, 74);
    stop-opacity: 0.9;
  }

  .accent-tip {
    stop-color: rgb(128, 132, 148);
    stop-opacity: 0.75;
  }

  .arrow {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  &.on-light {
    color: rgb(56, 60, 64);

    .base {
      fill: rgba(236, 237, 242, 0.95);
      stroke: rgba(0, 0, 0, 0.08);
    }

    .accent {
      stroke: rgba(0, 0, 0, 0.08);
    }

    .accent-edge {
      stop-color: rgb(196, 199, 210);
    }

    .accent-tip {
      stop-color: rgb(226, 228, 235);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    transition: opacity 0.15s;
  }
`;
