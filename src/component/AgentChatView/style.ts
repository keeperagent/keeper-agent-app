import styled, { css, keyframes } from "styled-components";
import { ITheme } from "@/style/theme";
import { markdownStyles } from "@/style/markdown";
import { calmScrollbar } from "@/style/scrollbar";

const dotBounce = keyframes`
  0%, 80%, 100% {
    transform: scale(0);
    opacity: 0.5;
  }
  40% {
    transform: scale(1);
    opacity: 1;
  }
`;

const spin = keyframes`
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
`;

const ExecutingToolBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.3rem 0.8rem 0.3rem 0.5rem;
  border-radius: 2rem;
  background: ${({ theme }: { theme: ITheme }) =>
    theme?.colorBgTag || "rgba(0,0,0,0.06)"};
  border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  font-size: 1.2rem;
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  white-space: nowrap;

  .spinner {
    width: 1.2rem;
    height: 1.2rem;
    border: 2px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
    border-top-color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorPrimary || "#1677ff"};
    border-radius: 50%;
    animation: ${spin} 0.8s linear infinite;
    flex-shrink: 0;
  }
`;

const DropOverlay = styled.div`
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  border-radius: var(--border-radius);
  pointer-events: none;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 1.5rem;
  font-weight: 500;
`;

const agentAnswerStyles = css`
  .message.assistant + .message.user {
    margin-top: 3.2rem;
  }

  .message.assistant .bubble > .markdown-content {
    line-height: 1.55;
    color: ${({ theme }: { theme: ITheme }) =>
      `color-mix(in srgb, ${theme?.colorTextPrimary} 85%, ${theme?.colorTextSecondary})`};

    h1,
    h2,
    h3,
    h4,
    h5,
    h6,
    strong {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }

    h1,
    h2,
    h3,
    h4,
    h5,
    h6 {
      margin: 2rem 0 0.6rem;
      font-size: 1.4rem;

      &:first-child {
        margin-top: 0;
      }
    }

    h1,
    h2 {
      font-size: 1.6rem;
    }

    hr {
      margin: 1.8rem 0;
      border-top-color: ${({ theme }: { theme: ITheme }) =>
        theme?.colorBorderSubtle};
    }

    /* the line above already separates the parts */
    hr + * {
      margin-top: 0;
    }

    /* space for numbers up to "99.", or they are cut off at the edge */
    ol {
      padding-left: 3.2rem;
    }

    table {
      margin: 1rem 0;
      line-height: 1.5;
    }

    > :last-child {
      margin-bottom: 0;
    }

    th,
    td {
      padding: 0.8rem 1.6rem 0.8rem 0;
      border: none;
      border-bottom: 1px solid
        ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
    }

    th {
      font-weight: 500;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      background: none;
    }

    tr:last-child td {
      border-bottom: none;
    }
  }
`;

// one conversation message (ChatMessage): user bubble on the right, agent
// reply on the left, footer with time and copy. Shared with the Workflow
// Agent panel.
export const chatMessageStyles = css`
  .message {
    display: flex;
    flex-direction: column;
    margin-bottom: var(--margin-bottom-small);
    // off-screen messages skip layout and paint until scrolled near; "auto"
    // remembers each one's real height once rendered, so scrolling stays steady
    content-visibility: auto;
    contain-intrinsic-size: auto 12rem;

    &.user {
      align-items: flex-end;
      width: 100%;

      .message-content {
        flex-direction: row;
        justify-content: flex-end;
        align-items: flex-end;
        width: 100%;
        max-width: 100%;
      }

      .message-bubble-wrapper {
        align-items: flex-end;
        display: flex;
        flex-direction: column;
        max-width: 75%;
      }

      .bubble {
        /* rounded, with a small corner toward the edge it comes from */
        border-radius: 1.2rem 1.2rem 0.4rem 1.2rem;
        background: ${({ theme }: { theme: ITheme }) =>
          theme?.colorBgUserMessage};
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
        border: 1px solid
          ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
      }

      .message-footer {
        justify-content: flex-end;
      }
    }

    &.assistant {
      align-items: flex-start;
      width: 100%;

      .message-content {
        flex-direction: row;
        width: 100%;
      }

      .message-bubble-wrapper {
        align-items: flex-start;
        width: 100%;
      }

      .bubble {
        background: transparent;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
        border: none;
        box-shadow: none;
        padding-left: 0;
        padding-right: 0;
        padding-bottom: 0;
        width: 100%;
      }

      .message-footer {
        justify-content: flex-start;
      }
    }

    &.tool {
      align-items: flex-start;

      .label {
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      }

      .bubble {
        background: transparent;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
        border: none;
        box-shadow: none;
        padding-left: 0;
        padding-right: 0;
        font-size: 1.1rem;
      }
    }

    .message-content {
      display: flex;
      align-items: flex-end;
      gap: 0.8rem;
      max-width: 100%;
    }

    .message-bubble-wrapper {
      display: flex;
      flex-direction: column;
      max-width: 100%;
    }

    .label {
      font-size: 1.1rem;
      margin-bottom: 0.4rem;
      font-weight: 600;
    }

    .bubble {
      padding: var(--padding-small);
      border-radius: 1.2rem;
      font-size: 1.35rem;
      line-height: 1.7rem;
      word-break: break-word;
      box-shadow: var(--shadow-sm);

      &:not(:has(.markdown-content)) {
        white-space: pre-wrap;
      }

      .markdown-content {
        ${markdownStyles}
      }
    }

    .message-footer {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-top: 0.5rem;
    }

    .timestamp {
      font-size: 1rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }

    .copy-icon {
      height: 1.2rem;
      width: 1.2rem;
      cursor: pointer;
      display: flex;
      justify-content: center;
      align-items: center;
      opacity: 0.6;
      transition: opacity 0.2s ease;
      margin-left: 0.5rem;

      &.copied {
        animation: slideDown 0.3s ease-in-out;

        svg {
          fill: var(--color-success);
        }
      }

      &:hover {
        opacity: 1;
      }

      svg {
        width: 100%;
        height: 100%;
        fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
      }
    }
  }

  ${agentAnswerStyles}
`;

export const chatHistoryMarkerStyles = css`
  .date-separator {
    display: flex;
    justify-content: center;
    margin: 0.4rem 0 1.2rem;

    span {
      padding: 0.2rem 1rem;
      font-size: 1.1rem;
      border-radius: 1rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      background: ${({ theme }: { theme: ITheme }) =>
        theme?.colorBgTransparent};
    }
  }

  .conversation-start {
    margin: 0.4rem 0 1.6rem;
    text-align: center;
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

export const chatScrollOverlayStyles = css`
  .older-loading {
    position: absolute;
    top: 0.8rem;
    left: 50%;
    transform: translateX(-50%);
    padding: 0.4rem 1.2rem;
    border-radius: 1.2rem;
    pointer-events: none;
    border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBgPrimary};
  }

  .jump-to-latest {
    position: absolute;
    right: 1.6rem;
    bottom: 1.2rem;
    width: 2.8rem;
    height: 2.8rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    cursor: pointer;
    border: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBgUserMessage};
    box-shadow: 0 0.2rem 0.8rem rgba(0, 0, 0, 0.18);
    transition:
      transform 0.15s ease-in-out,
      border-color 0.15s ease-in-out;
    animation: jump-to-latest-in 0.15s ease-out;

    svg {
      fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }

    &:hover {
      transform: translateY(-0.2rem);
      border-color: ${({ theme }: { theme: ITheme }) =>
        theme?.colorBorderHover};
    }

    .new-dot {
      position: absolute;
      top: 0;
      right: 0;
      width: 0.8rem;
      height: 0.8rem;
      border-radius: 50%;
      background: var(--color-text-hover);
    }
  }

  @keyframes jump-to-latest-in {
    from {
      opacity: 0;
      transform: translateY(0.6rem);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
`;

const CHAT_SIDE_SPACE = "max(1.5rem, calc((100% - 82rem) / 2))";

const AgentChatViewWrapper = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: hidden;

  .hidden-file-input {
    display: none;
  }

  .error-alert {
    margin-bottom: var(--margin-bottom);
  }

  .conversation-area {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .conversation {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 1.5rem ${CHAT_SIDE_SPACE};
    padding-right: calc(${CHAT_SIDE_SPACE} - 0.5rem);
    ${calmScrollbar}
    border: none;
    border-radius: var(--border-radius);
    background-color: transparent;
    max-height: 100%;

    ${chatMessageStyles}
    ${chatHistoryMarkerStyles}
  }

  ${chatScrollOverlayStyles}

  .jump-to-latest {
    right: ${CHAT_SIDE_SPACE};
  }

  .composer {
    margin-top: var(--margin-top);
    padding: 0 ${CHAT_SIDE_SPACE} 1.5rem;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
  }
`;

const LoadingDotsWrapper = styled.span`
  display: inline-flex;
  align-items: center;
  margin-left: 0.3em;
  vertical-align: middle;

  span {
    display: inline-block;
    width: 0.4em;
    height: 0.4em;
    border-radius: 50%;
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorTextPrimary};
    margin: 0 0.15em;
    animation: ${dotBounce} 1.4s infinite ease-in-out both;

    &:nth-child(1) {
      animation-delay: -0.32s;
    }

    &:nth-child(2) {
      animation-delay: -0.16s;
    }

    &:nth-child(3) {
      animation-delay: 0s;
    }
  }
`;

const ComposerStatus = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--color-text-secondary, #666);
`;

const SecretWarning = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--color-text-secondary, #666);
`;

const ComposerMeta = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 6px;
  width: 100%;
`;

export {
  AgentChatViewWrapper,
  DropOverlay,
  LoadingDotsWrapper,
  ExecutingToolBadge,
  ComposerStatus,
  SecretWarning,
  ComposerMeta,
};
