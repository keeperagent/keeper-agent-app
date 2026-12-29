import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div<{ $isActive: boolean; $isDisabled: boolean }>`
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.7rem 0.8rem;
  margin-bottom: 0.2rem;
  border-radius: 0.8rem;
  cursor: ${({ $isDisabled }) => ($isDisabled ? "not-allowed" : "pointer")};
  opacity: ${({ $isDisabled }) => ($isDisabled ? 0.4 : 1)};
  background: ${({
    $isActive,
    theme,
  }: {
    $isActive: boolean;
    theme: ITheme;
  }) => ($isActive ? theme?.colorBgTag : "transparent")};
  transition: background 0.15s ease;

  &:last-child {
    margin-bottom: 0;
  }

  &:hover {
    background: ${({
      $isDisabled,
      theme,
    }: {
      $isDisabled: boolean;
      theme: ITheme;
    }) => ($isDisabled ? "transparent" : theme?.colorBgTag)};
  }

  .logo {
    width: 1.8rem;
    height: 1.8rem;
    flex-shrink: 0;
    border-radius: 0.4rem;
    object-fit: contain;
  }

  .text {
    flex: 1;
    min-width: 0;
  }

  .name,
  .description {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name {
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }

  .description {
    margin-top: 0.2rem;
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .check {
    flex-shrink: 0;
    font-size: 1.4rem;
    color: var(--color-success);
  }
`;

export { Wrapper };
