import styled from "styled-components";

const BookMarkButtonWrapper = styled.button`
  --default-position: 32px;
  --default-y: 0px;
  --icon-background-height: 19px;
  --icon-color-default: #e4e4ff;
  --icon-color-active: var(--color-success);
  --unsaved: #4f46e5;
  --saved: #1e2235;
  --background: var(--unsaved);

  outline: none;
  border: none;
  // same trick as the Play button: the circle grows from one color to the other
  background: radial-gradient(
    circle,
    var(--saved) 0%,
    var(--saved) 50%,
    var(--unsaved) 50.5%,
    var(--unsaved) 100%
  );
  background-size: 400% 400%;
  background-position: 0 0;
  transition:
    background-position 0.8s ease,
    transform 0.3s;
  font-size: 1.1rem;
  font-weight: 500;
  color: #f9faff;
  height: 2.9rem;
  padding: 0 1.4rem 0 0.5rem;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
  border-radius: 5px;

  &.saved {
    --background: var(--saved);
    background-position: 50% 50%;
  }

  &:hover {
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(1px) scale(0.97);
  }

  &:focus-visible {
    box-shadow: 0 0 0 2px #fff;
  }

  .icon {
    position: relative;
    z-index: 1;
    transform: scale(0.8);
    left: -1px;

    // background animation when animated
    &:before {
      content: "";
      position: absolute;
      top: 5px;
      left: 6px;
      width: 12px;
      height: 14px;
      border-radius: 1px;
      clip-path: inset(0 -1px var(--icon-background-height) -1px round 1px);
      background: var(--icon-color, var(--icon-color-default));
      transition: background var(--duration, 0.5s) ease 0.01s;
    }

    svg {
      display: block;
      width: 24px;
      height: 28px;
      min-width: 24px;
      min-height: 28px;
      stroke: var(--icon-color, var(--icon-color-default));
      stroke-width: 2px;
      stroke-linejoin: round;
      stroke-linecap: round;
      position: relative;
      z-index: 1;
      transform: translateZ(0);
      clip-path: inset(5px 0 0 0);

      path {
        fill: var(--fill, var(--background));
        transition:
          fill var(--duration, 0.5s) ease 0.01s,
          stroke var(--duration, 0.5s) ease 0.01s;

        &.default {
          --fill: var(--background);
          clip-path: circle(var(--default-position) at 50% 100%);
        }

        &.filled {
          --fill: var(--icon-color, var(--icon-color-default));
        }

        &.default,
        &.filled {
          transform: translateY(var(--default-y));
        }
      }
    }
  }
`;

export { BookMarkButtonWrapper };
