import styled from "styled-components";
import { ITheme } from "@/style/theme";

const OutlineButtonWrapper = styled.button`
  height: 2.6rem;
  padding: 0 0.8rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  flex-shrink: 0;
  font-size: 1.1rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  border-radius: 0.8rem;
  border: 1px solid
    ${({ theme }: { theme: ITheme }) => theme.colorBorderOutlineBtn};
  background-color: transparent;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextOutlineBtn};
  transition: background-color 0.2s ease-in-out;

  &:hover:not(:disabled) {
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme.colorBorderSubtle};
  }

  &.danger {
    color: var(--color-error);
    border-color: var(--color-error);
  }

  &.primary {
    color: #fff;
    border-color: var(--color-primary);
    background-color: var(--color-primary);
  }

  &.primary:hover:not(:disabled) {
    background-color: var(--color-primary);
    opacity: 0.85;
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-light);
    outline-offset: 2px;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  svg {
    width: 1.4rem;
    height: 1.4rem;
  }
`;

export { OutlineButtonWrapper };
