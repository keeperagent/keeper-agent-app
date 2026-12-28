import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { cardBaseStyle } from "@/style/card";

const Wrapper = styled.div`
  ${cardBaseStyle}
  overflow: hidden;
  transition:
    border-color 0.25s ease,
    background-color 0.25s ease;

  .header {
    width: 100%;
    padding: 1.4rem 1.8rem;
    display: flex;
    align-items: center;
    gap: 1.4rem;
    border: none;
    background: none;
    font-family: inherit;
    text-align: left;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
    cursor: pointer;
    transition: padding 0.25s ease;

    &:disabled {
      cursor: default;
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary-light);
      outline-offset: -2px;
      border-radius: 1.4rem;
    }
  }

  .marker {
    flex-shrink: 0;
    width: 2.6rem;
    height: 2.6rem;
    box-sizing: border-box;
    display: flex;
    justify-content: center;
    align-items: center;
    border-radius: 50%;
    border: 1px solid ${({ theme }: { theme: ITheme }) => theme.colorBorder};
    font-size: 1.2rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .title {
    flex: 1;
    min-width: 0;
    font-size: 1.4rem;
    font-weight: 600;
  }

  .arrow {
    display: flex;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    transition: opacity 0.25s ease;
  }

  .done-label {
    font-size: 1.2rem;
    color: var(--color-success);
  }

  .body {
    display: grid;
    grid-template-rows: 0fr;
    opacity: 0;
    visibility: hidden;
    transition:
      grid-template-rows 0.25s ease,
      opacity 0.25s ease,
      visibility 0.25s;
  }

  .body-content {
    min-height: 0;
    overflow: hidden;
    padding: 0 1.8rem 0 5.8rem;
  }

  .description {
    margin: 0 0 1.6rem;
    font-size: 1.3rem;
    line-height: 1.6;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .action {
    padding-bottom: 1.8rem;
  }

  &.open {
    border-color: ${({ theme }: { theme: ITheme }) =>
      `color-mix(in srgb, var(--color-primary-light) 50%, ${theme.colorBgStatistic})`};
    background-color: ${({ theme }: { theme: ITheme }) =>
      `color-mix(in srgb, var(--color-primary-light) 8%, ${theme.colorBgStatistic})`};

    .header {
      padding-bottom: 0.6rem;
      cursor: default;
    }

    .arrow {
      opacity: 0;
    }

    .marker {
      border-color: transparent;
      background-color: var(--color-primary);
      color: var(--color-white);
    }

    .body {
      grid-template-rows: 1fr;
      opacity: 1;
      visibility: visible;
    }
  }

  &.done {
    .marker {
      border: none;
    }

    .title {
      font-weight: 500;
      color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    }
  }

  &:not(.open):not(.done):hover {
    border-color: ${({ theme }: { theme: ITheme }) =>
      `color-mix(in srgb, ${theme.colorTextPrimary} 12%, ${theme.colorBorder})`};
    background-color: ${({ theme }: { theme: ITheme }) =>
      `color-mix(in srgb, ${theme.colorTextPrimary} 3%, ${theme.colorBgStatistic})`};
  }

  @media (prefers-reduced-motion: reduce) {
    &,
    .header,
    .arrow,
    .body {
      transition: none;
    }
  }
`;

export { Wrapper };
