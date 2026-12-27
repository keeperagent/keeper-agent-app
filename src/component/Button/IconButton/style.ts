import styled from "styled-components";
import { ITheme } from "@/style/theme";

const IconButtonWrapper = styled.button`
  width: 2.6rem;
  height: 2.6rem;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  border: none;
  border-radius: 0.8rem;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  background-color: ${({ theme }: { theme: ITheme }) =>
    theme.colorBorderSubtle};
  transition: background-color 0.2s ease-in-out;

  &:hover {
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
    background-color: ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  }

  &.danger:hover {
    color: var(--color-error);
  }

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }

  &.spin {
    cursor: default;
  }

  &.spin svg {
    animation: icon-button-spin 1s linear infinite;
  }

  @keyframes icon-button-spin {
    to {
      transform: rotate(360deg);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-light);
    outline-offset: 2px;
  }

  svg {
    width: 1.3rem;
    height: 1.3rem;
    fill: currentColor;
  }
`;

const IconButtonGroup = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.8rem;
`;

export { IconButtonWrapper, IconButtonGroup };
