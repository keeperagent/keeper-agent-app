import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";

const draw = keyframes`
  from {
    stroke-dashoffset: 1;
    opacity: 0;
  }
  15% {
    opacity: 1;
  }
`;

const pop = keyframes`
  0% {
    transform: scale(0.3) rotate(-18deg);
    opacity: 0;
  }
  60% {
    transform: scale(1.08) rotate(5deg);
    opacity: 1;
  }
`;

const hop = keyframes`
  50% {
    transform: scaleY(1.25);
  }
`;

const wiggle = keyframes`
  30% {
    transform: rotate(-9deg);
  }
  70% {
    transform: rotate(7deg);
  }
`;

const Wrapper = styled.div`
  --bounce: cubic-bezier(0.34, 1.56, 0.64, 1);
  --run: cubic-bezier(0.3, 0, 0.2, 1);
  --trade: #7fc8a9;
  --chat: #a79dff;
  --pill-base: #202020;
  --accent: var(--trade);
  // 2px border + the closed button (37px)
  --closed: 39px;

  position: relative;
  display: flex;
  flex-shrink: 0;
  height: 32px;
  margin-left: auto;
  padding: 2px;
  border-radius: 8px;
  background: ${({ theme }: { theme: ITheme }) => theme?.colorBgTransparent};

  &.light {
    --trade: #35866a;
    --chat: #6356d8;
    --pill-base: #ffffff;
  }

  &.is-chat {
    --accent: var(--chat);
  }

  // the front edge runs first and the back edge follows, so the pill stretches
  .pill {
    position: absolute;
    top: 2px;
    bottom: 2px;
    left: 2px;
    right: var(--closed);
    border-radius: 6px;
    background: color-mix(in srgb, var(--accent) 18%, var(--pill-base));
    transition:
      left 0.32s var(--run),
      right 0.5s var(--bounce),
      background 0.4s;
  }

  &.is-chat .pill {
    left: var(--closed);
    right: 2px;
    transition:
      left 0.5s var(--bounce),
      right 0.32s var(--run),
      background 0.4s;
  }

  button {
    position: relative;
    display: flex;
    align-items: center;
    height: 28px;
    padding: 0 11px;
    border: none;
    border-radius: 6px;
    outline: none;
    background: none;
    cursor: pointer;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    transition: color 0.3s;

    &:hover {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }

    &.active {
      color: var(--accent);
      cursor: default;
    }

    &:focus-visible {
      box-shadow: 0 0 0 2px
        ${({ theme }: { theme: ITheme }) => theme?.colorBorderHover};
    }
  }

  svg {
    flex: none;
    width: 15px;
    height: 15px;
    overflow: visible;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  // only the open view shows its name
  .name {
    display: grid;
    grid-template-columns: 0fr;
    transition: grid-template-columns 0.45s var(--bounce);

    span {
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      font-size: 1.2rem;
      font-weight: 500;
      opacity: 0;
      transition: opacity 0.2s;

      &::before {
        content: "";
        display: inline-block;
        width: 7px;
      }
    }
  }

  .active .name {
    grid-template-columns: 1fr;

    span {
      opacity: 1;
      transition-delay: 0.12s;
    }
  }

  .part {
    stroke-dasharray: 1 2;
  }

  .bar {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }

  .bubble {
    transform-box: view-box;
    transform-origin: 50% 100%;
  }

  &.animated .active {
    .bar {
      animation: ${draw} 0.45s var(--bounce) backwards;
      animation-delay: calc(var(--order) * 55ms + 80ms);
    }

    .trend {
      animation: ${draw} 0.55s ease-out 0.32s backwards;
    }

    .bubble {
      animation: ${pop} 0.55s var(--bounce) 0.05s backwards;
    }

    .text-line {
      animation: ${draw} 0.28s ease-out backwards;
      animation-delay: calc(var(--order) * 130ms + 260ms);
    }
  }

  button:not(.active):hover {
    .bar {
      animation: ${hop} 0.5s ease-in-out;
      animation-delay: calc(var(--order) * 45ms);
    }

    .chat {
      transform-origin: 50% 100%;
      animation: ${wiggle} 0.5s ease-in-out;
    }
  }
`;

export { Wrapper };
