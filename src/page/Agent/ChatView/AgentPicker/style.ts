import styled from "styled-components";
import { ITheme } from "@/style/theme";

const PickerButton = styled.button`
  min-width: 0;
  max-width: 24rem;
  height: 2.4rem;
  margin-left: 0.4rem;
  padding: 0 0.8rem;
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 1.1rem;
  cursor: pointer;
  border-radius: 1.2rem;
  border: none;
  background: transparent;
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  transition: background 0.15s ease;

  &:hover,
  &.ant-popover-open {
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-light);
    outline-offset: 2px;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .logo {
    width: 1.4rem;
    height: 1.4rem;
    flex-shrink: 0;
    border-radius: 0.3rem;
    object-fit: contain;
  }

  .note {
    flex-shrink: 0;
    font-size: 1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .arrow {
    flex-shrink: 0;
    font-size: 0.9rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

const SearchWrapper = styled.div`
  margin-bottom: 0.8rem;
`;

export { PickerButton, SearchWrapper };
