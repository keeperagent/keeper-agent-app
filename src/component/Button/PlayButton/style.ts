import styled from "styled-components";

const PlayButtonWrapper = styled.button`
  --play: #7fc8a9;
  --stop: #ff6767;

  display: flex;
  align-items: center;
  gap: 0.8rem;
  height: 2.8rem;
  padding: 0 1.4rem 0 1rem;
  border: none;
  border-radius: 4px;
  outline: none;
  cursor: pointer;
  color: #fff;
  font-size: 1.2rem;
  font-weight: 500;
  // the circle grows from one color to the other
  background: radial-gradient(
    circle,
    var(--stop) 0%,
    var(--stop) 50%,
    var(--play) 50.5%,
    var(--play) 100%
  );
  background-size: 400% 400%;
  background-position: 0 0;
  transition:
    background-position 0.8s ease,
    transform 0.3s;

  &:hover {
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(1px) scale(0.97);
  }

  &:focus-visible {
    box-shadow: 0 0 0 2px #fff;
  }

  &.running,
  &.stopping {
    background-position: 50% 50%;
  }

  // two halves of a play icon
  .icon {
    position: relative;
    flex: none;
    width: 12px;
    height: 12px;

    i {
      position: absolute;
      inset: 0;
      background: #fff;
      transition: clip-path 0.55s cubic-bezier(0.34, 1.4, 0.64, 1);

      &:first-child {
        clip-path: polygon(8% 0, 55% 27%, 55% 73%, 8% 100%);
      }

      &:last-child {
        clip-path: polygon(54% 26.4%, 100% 50%, 100% 50%, 54% 73.6%);
      }
    }
  }

  // two halves of a square
  &.running .icon i {
    &:first-child {
      clip-path: polygon(6% 6%, 51% 6%, 51% 94%, 6% 94%);
    }

    &:last-child {
      clip-path: polygon(50% 6%, 94% 6%, 94% 94%, 50% 94%);
    }
  }

  // two bars that jump until the app answers
  &.starting,
  &.stopping {
    cursor: default;
    animation: play-button-pulse 1.4s ease-out infinite;

    .icon i {
      animation: play-button-hop 0.7s ease-in-out infinite;

      &:first-child {
        clip-path: polygon(8% 0, 36% 0, 36% 100%, 8% 100%);
      }

      &:last-child {
        clip-path: polygon(64% 0, 92% 0, 92% 100%, 64% 100%);
        animation-delay: 0.18s;
      }
    }
  }

  &.starting {
    --pulse: rgba(127, 200, 169, 0.5);
  }

  &.stopping {
    --pulse: rgba(255, 103, 103, 0.5);
  }

  @keyframes play-button-hop {
    0%,
    60%,
    100% {
      transform: scaleY(1);
    }
    30% {
      transform: scaleY(0.45);
    }
  }

  @keyframes play-button-pulse {
    0% {
      box-shadow: 0 0 0 0 var(--pulse);
    }
    70%,
    100% {
      box-shadow: 0 0 0 8px transparent;
    }
  }
`;

export { PlayButtonWrapper };
