import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";

const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
`;

const StopButtonWrapper = styled.button`
  position: relative;
  width: 2.8rem;
  height: 2.8rem;
  padding: 0;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  box-shadow: none;
  outline: none;
  cursor: pointer;
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  background-color: color-mix(
    in srgb,
    ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 22%,
    transparent
  );

  &:focus-visible {
    outline: 2px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderInput};
    outline-offset: 2px;
  }

  &::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 50%;
    padding: 2px;
    background: conic-gradient(
      from 0deg,
      transparent 0deg,
      transparent 120deg,
      color-mix(in srgb, var(--color-text-hover) 35%, transparent) 220deg,
      var(--color-text-hover) 360deg
    );
    -webkit-mask:
      linear-gradient(#000 0 0) content-box,
      linear-gradient(#000 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    animation: ${spin} 1s linear infinite;
    pointer-events: none;
  }

  .stop-square {
    display: block;
    width: 1rem;
    height: 1rem;
    border-radius: 0.2rem;
    background-color: currentColor;
    opacity: 0.8;
    transition: opacity 0.15s;
  }

  &:hover .stop-square {
    opacity: 1;
  }
`;

export { StopButtonWrapper };
