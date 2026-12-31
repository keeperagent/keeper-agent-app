import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";

const spin = keyframes`
  to {
    rotate: 360deg;
  }
`;

const SendButtonWrapper = styled.button`
  --bounce: cubic-bezier(0.34, 1.56, 0.64, 1);

  position: relative;
  width: 2.8rem;
  height: 2.8rem;
  padding: 0;
  flex-shrink: 0;
  border: none;
  border-radius: 50%;
  box-shadow: none;
  outline: none;
  cursor: pointer;
  color: ${({ theme }: { theme: ITheme }) => theme?.colorBgCard};
  background-color: ${({ theme }: { theme: ITheme }) =>
    theme?.colorTextPrimary};
  transition:
    background-color 0.35s,
    color 0.35s,
    transform 0.3s;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
  }

  &:active:not(:disabled) {
    transform: scale(0.92);
  }

  &:focus-visible {
    outline: 2px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderInput};
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    background-color: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 28%,
      transparent
    );
  }

  // the arrow and the square are cut at the edge of the circle
  .content {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    overflow: hidden;
  }

  .arrow,
  .square {
    position: absolute;
    inset: 0;
    margin: auto;
    transition:
      transform 0.45s var(--bounce),
      opacity 0.2s,
      background-color 0.2s;
  }

  .arrow {
    display: flex;
    width: 16px;
    height: 16px;
  }

  .square {
    width: 1rem;
    height: 1rem;
    border-radius: 0.2rem;
    background-color: currentColor;
    opacity: 0;
    transform: translateY(2rem) scale(0.4);
  }

  .ring {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    padding: 2px;
    background: conic-gradient(
      transparent 120deg,
      color-mix(in srgb, var(--color-text-hover) 35%, transparent) 220deg,
      var(--color-text-hover) 360deg
    );
    -webkit-mask:
      linear-gradient(#000 0 0) content-box,
      linear-gradient(#000 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    opacity: 0;
    transform: scale(0.7);
    transition:
      opacity 0.25s,
      transform 0.45s var(--bounce);
    pointer-events: none;
  }

  &.working {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    background-color: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 22%,
      transparent
    );

    .arrow {
      opacity: 0;
      transform: translateY(-2.2rem);
      transition:
        transform 0.3s cubic-bezier(0.5, 0, 0.9, 0.4),
        opacity 0.3s;
    }

    .square {
      opacity: 1;
      transform: none;
      transition-delay: 0.1s, 0.1s, 0s;
    }

    .ring {
      opacity: 1;
      transform: none;
      transition-delay: 0.15s;
      animation: ${spin} 1s linear infinite;
    }
  }

  &.can-hover:hover .square {
    background-color: #ff6767;
  }
`;

export { SendButtonWrapper };
