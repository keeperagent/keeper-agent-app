import { css } from "styled-components";

/**
 * Each icon makes its own small move when the user points at its button.
 * To use it: put the class "icon-motion" on the button (IconButton already
 * has it). The icon itself has a class like "icon-edit", and its moving parts
 * have names like "pencil" or "lid".
 */
const iconMotionStyle = css`
  .icon-motion svg {
    overflow: visible;
  }
  .icon-motion svg :is(path, rect) {
    transform-box: fill-box;
    transform-origin: center;
  }

  @media (prefers-reduced-motion: no-preference) {
    /* a button that already spins (loading) keeps its own animation */
    .icon-motion:not(:disabled, .spin):hover {
      .icon-edit .pencil {
        animation: iconWrite 0.5s ease-in-out;
      }
      .icon-edit .ink {
        animation: iconInk 0.5s ease-out;
      }
      .icon-eye {
        animation: iconBlink 0.34s ease-in-out;
      }
      .icon-copy .front {
        animation: iconPageUp 0.42s ease-in-out;
      }
      .icon-copy .back {
        animation: iconPageDown 0.42s ease-in-out;
      }
      .icon-play {
        animation: iconForward 0.34s ease-out;
      }
      .icon-stop {
        animation: iconPress 0.3s ease-out;
      }
      .icon-script .dot {
        animation: iconPop 0.3s ease-out backwards;
      }
      .icon-script .dot:nth-child(3) {
        animation-delay: 0.12s;
      }
      .icon-script .dot:nth-child(4) {
        animation-delay: 0.18s;
      }
      .icon-script .dot:nth-child(5) {
        animation-delay: 0.24s;
      }
      .icon-mix path {
        animation: iconPop 0.3s ease-out backwards;
      }
      .icon-mix path:nth-child(2) {
        animation-delay: 0.09s;
      }
      .icon-mix path:nth-child(3) {
        animation-delay: 0.18s;
      }
      .icon-lookup .glass {
        animation: iconSearch 0.56s ease-in-out;
      }
      .icon-column .line {
        transform-origin: top;
        animation: iconGrow 0.3s ease-out backwards;
      }
      .icon-column .line:last-child {
        animation-delay: 0.1s;
      }
      .icon-calculator .sign {
        animation: iconPop 0.28s ease-out backwards;
      }
      .icon-calculator .sign:nth-child(3) {
        animation-delay: 0.07s;
      }
      .icon-calculator .sign:nth-child(4) {
        animation-delay: 0.14s;
      }
      .icon-calculator .sign:nth-child(5) {
        animation-delay: 0.21s;
      }
      .icon-reload {
        animation: iconTurn 0.52s cubic-bezier(0.3, 1.35, 0.5, 1);
      }
      .icon-refresh,
      .icon-setting {
        animation: iconHalfTurn 0.5s cubic-bezier(0.3, 1.35, 0.5, 1);
      }
      .icon-duration .glass {
        animation: iconHalfTurn 0.5s cubic-bezier(0.3, 1.35, 0.5, 1);
      }
      .icon-undo {
        animation: iconPullLeft 0.36s ease-out;
      }
      .icon-redo {
        animation: iconPullRight 0.36s ease-out;
      }
      .icon-expand {
        animation: iconExpand 0.36s ease-out;
      }
      .icon-compress {
        animation: iconPress 0.36s ease-out;
      }
      .icon-book .page {
        transform-origin: right;
        animation: iconPage 0.46s ease-in-out;
      }
      .icon-filter path {
        animation: iconFunnel 0.4s ease-in-out;
      }
      .icon-flame {
        transform-origin: 50% 100%;
        animation: iconFlicker 0.5s ease-in-out;
      }
      .icon-trash {
        animation: iconShake 0.38s ease-out;
      }
      .icon-trash .lid {
        animation: iconLid 0.46s ease-out;
      }
      .icon-folder {
        animation: iconFolder 0.4s ease-out;
      }
      .icon-pin {
        animation: iconSwing 0.42s ease-out;
      }
      .icon-pause rect {
        animation: iconBar 0.32s ease-in-out;
      }
      .icon-pause rect:last-child {
        animation-delay: 0.08s;
      }
    }
  }

  @keyframes iconFunnel {
    50% {
      transform: translateY(2px);
    }
  }

  @keyframes iconWrite {
    20% {
      transform: translate(-1px, 1px) rotate(-5deg);
    }
    40% {
      transform: translate(1px, 0) rotate(4deg);
    }
    60% {
      transform: translate(1px, 1px) rotate(-4deg);
    }
    80% {
      transform: translate(3px, 0) rotate(3deg);
    }
  }
  @keyframes iconInk {
    0% {
      opacity: 1;
      clip-path: inset(0 100% 0 0);
    }
    70% {
      opacity: 1;
      clip-path: inset(0);
    }
    100% {
      opacity: 0;
      clip-path: inset(0);
    }
  }
  @keyframes iconBlink {
    45% {
      transform: scaleY(0.1);
    }
  }
  @keyframes iconPageUp {
    45% {
      transform: translate(-3px, -3px);
    }
  }
  @keyframes iconPageDown {
    45% {
      transform: translate(3px, 3px);
    }
  }
  @keyframes iconForward {
    45% {
      transform: translateX(2px) scale(1.12);
    }
  }
  @keyframes iconPress {
    45% {
      transform: scale(0.76);
    }
  }
  @keyframes iconPop {
    0% {
      transform: scale(0.3);
    }
    65% {
      transform: scale(1.25);
    }
  }
  @keyframes iconSearch {
    25% {
      transform: translate(-5px, -1px);
    }
    50% {
      transform: translate(-5px, -6px);
    }
    75% {
      transform: translate(0, -6px);
    }
  }
  @keyframes iconGrow {
    0% {
      transform: scaleY(0);
    }
  }
  @keyframes iconTurn {
    to {
      transform: rotate(360deg);
    }
  }
  @keyframes iconHalfTurn {
    to {
      transform: rotate(180deg);
    }
  }
  @keyframes iconPullLeft {
    45% {
      transform: translateX(-3px) rotate(-14deg);
    }
  }
  @keyframes iconPullRight {
    45% {
      transform: translateX(3px) rotate(14deg);
    }
  }
  @keyframes iconExpand {
    45% {
      transform: scale(1.26);
    }
  }
  @keyframes iconPage {
    45% {
      transform: scaleX(0.62) skewY(8deg);
    }
  }
  @keyframes iconFlicker {
    20% {
      transform: scale(0.92, 1.16) skewX(-5deg);
    }
    45% {
      transform: scale(1.06, 0.93) skewX(4deg);
    }
    70% {
      transform: scale(0.96, 1.1) skewX(-3deg);
    }
  }
  @keyframes iconShake {
    25% {
      transform: rotate(-7deg);
    }
    50% {
      transform: rotate(7deg);
    }
    75% {
      transform: rotate(-4deg);
    }
  }
  @keyframes iconLid {
    35%,
    60% {
      transform: translate(2px, -4px) rotate(18deg);
    }
  }
  @keyframes iconFolder {
    40% {
      transform: rotate(-8deg) scale(1.14);
    }
    70% {
      transform: rotate(3deg);
    }
  }
  @keyframes iconSwing {
    30% {
      transform: rotate(-22deg);
    }
    65% {
      transform: rotate(14deg);
    }
  }
  @keyframes iconBar {
    40% {
      transform: scaleY(0.5);
    }
  }
`;

export { iconMotionStyle };
