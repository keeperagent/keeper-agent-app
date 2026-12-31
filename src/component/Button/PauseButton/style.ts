import styled from "styled-components";

const PauseButtonWrapper = styled.div`
  --pause: #f2a94b;
  --continue: var(--color-blue);
  --bounce: cubic-bezier(0.34, 1.56, 0.64, 1);

  && {
    display: grid;
    grid-template-columns: 0fr;
    margin-right: 0;
    opacity: 0;
    visibility: hidden;
    transform: translateX(-1.4rem) scale(0.9);
    transition:
      grid-template-columns 0.5s var(--bounce),
      transform 0.5s var(--bounce),
      margin 0.5s,
      opacity 0.25s;
  }

  &&.visible {
    grid-template-columns: 1fr;
    margin-right: 1rem;
    opacity: 1;
    visibility: visible;
    transform: none;
  }

  button {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    min-width: 0;
    height: 2.8rem;
    padding: 0 1.4rem 0 1rem;
    overflow: hidden;
    border: none;
    border-radius: 4px;
    outline: none;
    cursor: pointer;
    color: #fff;
    font-size: 1.2rem;
    font-weight: 500;
    // same trick as the Play button: the circle grows from one color to the other
    background: radial-gradient(
      circle,
      var(--pause) 0%,
      var(--pause) 50%,
      var(--continue) 50.5%,
      var(--continue) 100%
    );
    background-size: 400% 400%;
    background-position: 50% 50%;
    transition:
      padding 0.5s,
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
  }

  &&:not(.visible) button {
    padding: 0;
  }

  // how many profiles stopped already
  .fill {
    position: absolute;
    inset: 0;
    background: var(--continue);
    opacity: 0;
    transform-origin: 0 50%;
    transition:
      transform 0.45s cubic-bezier(0.22, 1, 0.36, 1),
      opacity 0.2s;
  }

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
        clip-path: polygon(8% 0, 36% 0, 36% 100%, 8% 100%);
      }

      &:last-child {
        clip-path: polygon(64% 0, 92% 0, 92% 100%, 64% 100%);
      }
    }
  }

  .pausing {
    .fill {
      opacity: 1;
    }

    .icon i {
      animation: pause-button-hop 0.7s ease-in-out infinite;

      &:last-child {
        animation-delay: 0.18s;
      }
    }
  }

  // the two bars become the two halves of a play icon
  .paused {
    background-position: 0 0;
    animation: pause-button-pulse 2s ease-out infinite;

    .icon i:first-child {
      clip-path: polygon(8% 0, 55% 27%, 55% 73%, 8% 100%);
    }

    .icon i:last-child {
      clip-path: polygon(54% 26.4%, 100% 50%, 100% 50%, 54% 73.6%);
    }
  }

  @keyframes pause-button-hop {
    0%,
    60%,
    100% {
      transform: scaleY(1);
    }
    30% {
      transform: scaleY(0.45);
    }
  }

  @keyframes pause-button-pulse {
    0% {
      box-shadow: 0 0 0 0 rgba(92, 122, 234, 0.55);
    }
    70%,
    100% {
      box-shadow: 0 0 0 8px rgba(92, 122, 234, 0);
    }
  }
`;

export { PauseButtonWrapper };
