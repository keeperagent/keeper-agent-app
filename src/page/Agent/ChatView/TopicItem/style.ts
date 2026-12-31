import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";

const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
`;

const Wrapper = styled.div`
  position: relative;
  height: 3.2rem;
  margin: 0 0.6rem;
  display: flex;
  align-items: center;
  border-radius: 0.6rem;

  &:hover,
  &.menu {
    background: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 5%,
      transparent
    );
  }

  &.open {
    background: rgba(133, 122, 233, 0.26);
  }

  .topic {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0 0.6rem 0 1rem;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    text-align: left;
    cursor: pointer;
    border: none;
    border-radius: inherit;
    background: transparent;
  }

  .title {
    flex: 1;
    min-width: 0;
    font-size: 1.2rem;
    color: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 75%,
      transparent
    );
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &.open .title {
    font-weight: 500;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }

  .time {
    flex-shrink: 0;
    font-size: 1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .running {
    width: 1rem;
    height: 1rem;
    flex-shrink: 0;
    border: 2px solid
      color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 25%,
        transparent
      );
    border-top-color: var(--color-text-hover);
    border-radius: 50%;
    animation: ${spin} 1s linear infinite;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }

  .menu-button {
    width: 0;
    height: 2.2rem;
    padding: 0;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    overflow: hidden;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    cursor: pointer;
    border: none;
    border-radius: 0.6rem;
    background: transparent;

    &:hover {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
      background: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 10%,
        transparent
      );
    }
  }

  &:hover,
  &.menu,
  &:has(:focus-visible) {
    .menu-button {
      width: 2.2rem;
      margin-right: 0.5rem;
    }

    .time {
      display: none;
    }
  }

  .topic:focus-visible,
  .menu-button:focus-visible {
    outline: 2px solid var(--color-primary-light);
    outline-offset: -2px;
  }

  &.renaming {
    box-shadow: inset 0 0 0 1px var(--color-primary-light);
  }

  && .rename-input,
  && .rename-input:hover,
  && .rename-input:focus {
    height: 100%;
    padding: 0 1rem;
    font-size: 1.2rem !important;
    font-weight: 400 !important;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    border: none !important;
    outline: none !important;
    box-shadow: none !important;
    background: transparent !important;
  }

  &&.open .rename-input {
    font-weight: 500 !important;
  }
`;

const MenuPopupWrapper = styled.div`
  && .ant-dropdown-menu-item {
    font-size: 1.2rem;
  }

  && .ant-dropdown-menu-item svg {
    width: 1rem;
    height: 1rem;
    min-width: 1rem;
  }
`;

export { Wrapper, MenuPopupWrapper };
