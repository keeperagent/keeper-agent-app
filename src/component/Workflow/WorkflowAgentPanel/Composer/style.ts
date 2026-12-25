import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const ComposerWrapper = styled.div`
  flex-shrink: 0;

  .box {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 0.8rem 0.8rem 0.6rem;
    border-radius: 1.2rem;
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

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    padding: 0 0.2rem;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    max-width: 16rem;
    padding: 0.2rem 0.4rem 0.2rem 0.8rem;
    font-size: 1.1rem;
    font-weight: 500;
    border-radius: 0.6rem;
    color: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorPrimary} 65%,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary}
    );
    background-color: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorPrimary} 22%,
      transparent
    );

    &.more {
      padding-right: 0.8rem;
    }

    &.reference {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
      background-color: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 20%,
        transparent
      );

      svg {
        flex-shrink: 0;
        opacity: 0.7;
      }

      .chip-remove:hover {
        background-color: color-mix(
          in srgb,
          ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 25%,
          transparent
        );
      }
    }
  }

  .chip-name {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .chip-remove {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.6rem;
    height: 1.6rem;
    cursor: pointer;
    border-radius: 0.4rem;
    color: inherit;
    opacity: 0.55;
    transition: opacity 0.15s;

    &:hover {
      opacity: 1;
      background-color: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorPrimary} 18%,
        transparent
      );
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

  .tool-icon {
    position: relative;
    display: inline-flex;
  }

  .tool-count {
    position: absolute;
    top: -0.6rem;
    right: -0.8rem;
    min-width: 1.4rem;
    height: 1.4rem;
    padding: 0 0.3rem;
    border-radius: 0.7rem;
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.4rem;
    text-align: center;
    color: #1f1f1f;
    background-color: var(--color-text-hover);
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

  .reset,
  .ghost {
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
`;

export const ReferencePickerWrapper = styled.div`
  width: 32rem;
  padding: 0.8rem;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;

  .reference-title {
    font-size: 1.3rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }

  .ant-select {
    width: 100%;
  }

  .ant-form-item {
    margin-bottom: 1rem;

    &:last-child {
      margin-bottom: 0;
    }
  }

  .ant-form-item-label {
    padding-bottom: 0.4rem;

    label {
      font-size: 1.2rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }
  }
`;
