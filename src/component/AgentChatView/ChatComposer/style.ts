import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const ChatComposerWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex-shrink: 0;
  width: 100%;

  .box {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 1rem 1rem 0.8rem;
    border-radius: 1.4rem;
    border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorBgSurface};
    transition: border-color 0.15s;

    &:hover,
    &:focus-within {
      border-color: ${({ theme }: { theme: ITheme }) =>
        theme?.colorBorderInput};
    }

    &.disabled {
      opacity: 0.7;
    }
  }

  .ant-input.custom-input {
    padding: 0.2rem 0.4rem;
    font-size: 1.3rem;
    line-height: 1.5;
    background: transparent !important;
    border: none !important;
    box-shadow: none !important;
    resize: none;
  }

  .toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .toolbar-start {
    display: flex;
    gap: 0.2rem;
  }

  .toolbar-end {
    display: flex;
    align-items: center;
    gap: 0.8rem;
  }

  .round-button.reset {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    background-color: transparent;
    transition:
      background-color 0.15s,
      color 0.15s;

    &:hover:not(:disabled) {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
      background-color: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 18%,
        transparent
      );
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.4;
    }
  }

  .tool svg {
    fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .round-button {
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
    transition: opacity 0.15s;

    &:focus-visible {
      outline: 2px solid
        ${({ theme }: { theme: ITheme }) => theme?.colorBorderInput};
      outline-offset: 2px;
    }
  }

  .send {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorBgCard};
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorTextPrimary};

    &:hover:not(:disabled) {
      opacity: 0.85;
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
  }

  .actions {
    width: 100%;
    display: flex;
    align-items: center;
    margin-top: var(--margin-top);

    .layout {
      display: flex;
      align-items: center;
      margin-right: auto;

      .icon {
        padding: 0.7rem;
        cursor: pointer;
        display: flex;
        justify-content: center;
        align-items: center;
        margin-right: 1.5rem;
        background-color: ${({ theme }: { theme: ITheme }) =>
          theme?.colorBgTransparent};
        border-radius: var(--border-radius);
        border: 1px solid
          ${({ theme }: { theme: ITheme }) => theme?.colorBorder};

        &:hover {
          svg {
            fill: ${({ theme }: { theme: ITheme }) => theme?.colorPrimary};
          }
        }

        &.active {
          border: 1px solid
            ${({ theme }: { theme: ITheme }) => theme?.colorPrimary};
        }

        svg {
          width: 1.7rem;
          height: 1.7rem;
          fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
        }
      }
    }

    .spacer {
      margin-right: auto;
    }
  }
`;
