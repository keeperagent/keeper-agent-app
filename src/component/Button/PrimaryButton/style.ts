import styled, { keyframes } from "styled-components";

const shake = keyframes`
  20% {
    transform: translateX(-7px);
  }
  40% {
    transform: translateX(6px);
  }
  60% {
    transform: translateX(-4px);
  }
  80% {
    transform: translateX(3px);
  }
`;

const flash = keyframes`
  20% {
    opacity: 0.85;
  }
`;

const run = keyframes`
  to {
    left: 115%;
  }
`;

const PrimaryButtonWrapper = styled.button`
  --success: #5fae8e;
  --error: #ff6767;

  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 4.2rem;
  padding: 0;
  border: none;
  border-radius: var(--border-radius);
  outline: none;
  overflow: hidden;
  cursor: pointer;
  color: white;
  font-size: 1.4rem;
  font-weight: 500;
  // the circle grows from one color to the other
  background: radial-gradient(
    circle,
    var(--color-primary) 0%,
    var(--color-primary) 50%,
    var(--success) 50.5%,
    var(--success) 100%
  );
  background-size: 400% 400%;
  background-position: 50% 50%;
  transition:
    background-position 0.8s ease,
    transform 0.3s,
    box-shadow 0.3s;

  &:hover:not(.busy) {
    transform: translateY(-1px);
    box-shadow: 0 6px 22px rgba(79, 70, 229, 0.45);
  }

  &:active:not(.busy) {
    transform: translateY(1px) scale(0.985);
  }

  &:focus-visible {
    box-shadow: 0 0 0 2px white;
  }

  &.busy {
    cursor: default;
  }

  &.success {
    background-position: 0 0;
  }

  .light {
    position: absolute;
    top: 0;
    bottom: 0;
    left: -40%;
    width: 30%;
    background: linear-gradient(
      100deg,
      transparent,
      rgba(255, 255, 255, 0.28),
      transparent
    );
    transform: skewX(-18deg);
  }

  // once on hover, again and again while it waits for the answer
  &:hover:not(.busy) .light {
    animation: ${run} 0.7s ease;
  }

  &.waiting .light {
    animation: ${run} 1.2s ease-in-out infinite;
  }

  .flash {
    position: absolute;
    inset: 0;
    background: var(--error);
    opacity: 0;
  }

  &.shaking {
    animation: ${shake} 0.45s;

    .flash {
      animation: ${flash} 0.7s;
    }
  }
`;

export { PrimaryButtonWrapper };
