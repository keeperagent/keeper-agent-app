import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";
import { compactMarkdownStyles } from "@/style/markdown";

const textScan = keyframes`
  0%   { background-position: -200% center; }
  100% { background-position: 200% center; }
`;

const dotPulse = keyframes`
  0%   { box-shadow: 0 0 0 0 rgba(82, 196, 26, 0.8); transform: scale(1); }
  70%  { box-shadow: 0 0 0 6px rgba(82, 196, 26, 0); transform: scale(1.15); }
  100% { box-shadow: 0 0 0 0 rgba(82, 196, 26, 0); transform: scale(1); }
`;

export const ToolCallRowWrapper = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-bottom: 0.5rem;

  &::before {
    content: "";
    position: absolute;
    left: -1.5rem;
    top: 2.1rem;
    bottom: -1rem;
    width: 1px;
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  }

  &:last-child::before {
    bottom: 0;
  }

  .tool-icon {
    position: absolute;
    left: -2.15rem;
    top: 0;
    width: 1.4rem;
    height: 1.8rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.4rem;
    line-height: 1;
  }

  .tool-row-header {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;

    .tool-row-top {
      display: flex;
      justify-content: flex-start;
      align-items: center;
      gap: 0.5rem;
    }

    .tool-action {
      flex-shrink: 0;
      font-size: 1.2rem;
      line-height: 1.8rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }

    .tool-name {
      font-size: 1.2rem;
      font-weight: 400;
      line-height: 1.8rem;
      color: ${({ theme }: { theme: ITheme }) =>
        `color-mix(in srgb, ${theme?.colorTextPrimary} 80%, ${theme?.colorTextSecondary})`};
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;

      &.tool-name--running {
        background: linear-gradient(
          90deg,
          ${({ theme }: { theme: ITheme }) =>
              theme?.colorTextSecondary || "#888"}
            0%,
          ${({ theme }: { theme: ITheme }) =>
              theme?.colorTextSecondary || "#888"}
            30%,
          var(--color-text-hover, #fff) 50%,
          ${({ theme }: { theme: ITheme }) =>
              theme?.colorTextSecondary || "#888"}
            70%,
          ${({ theme }: { theme: ITheme }) =>
              theme?.colorTextSecondary || "#888"}
            100%
        );
        background-size: 200% auto;
        background-clip: text;
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        animation: ${textScan} 3s linear infinite;
      }

      .tool-name-dim {
        font-size: 1rem;
        font-weight: 400;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      }
    }

    .type-chips {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.4rem;
    }

    .type-chip {
      padding: 0.1rem 0.5rem;
      border-radius: 4px;
      font-size: 1.1rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      background: ${({ theme }: { theme: ITheme }) =>
        theme?.colorBgTag || "rgba(0,0,0,0.08)"};
      border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
    }

    .type-more {
      font-size: 1.1rem;
    }

    .input-summary {
      padding: 0.5rem 0;
      font-size: 1.15rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      max-height: 10rem;
      overflow-y: auto;

      &.input-summary-md {
        white-space: normal;
        font-size: 1.15rem;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
        line-height: 1.6;
        word-break: break-word;

        ${compactMarkdownStyles}
      }
    }

    .tool-status {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-left: 0.5rem;
    }

    .pulse-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--color-success, #52c41a);
      flex-shrink: 0;
      animation: ${dotPulse} 1.4s ease-in-out infinite;
    }

    .approved,
    .rejected {
      font-size: 1rem;
    }

    .approved {
      color: var(--color-success);
    }

    .rejected {
      color: var(--color-error);
    }

    .result-count {
      font-size: 1rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }

    .tool-duration {
      font-size: 1rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      font-variant-numeric: tabular-nums;
    }

    .todo-counter {
      font-size: 1rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }

    .error-mark {
      color: var(--color-error, #ff4d4f);
      font-size: 2rem;
      font-weight: 700;
    }
  }

  .code-block {
    margin: 0.3rem 0 0;
    max-height: 20rem;
    overflow-y: auto;
    border-radius: 0.4rem;
    border: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};

    .cm-editor {
      border-radius: 0.4rem;
    }
  }
`;
