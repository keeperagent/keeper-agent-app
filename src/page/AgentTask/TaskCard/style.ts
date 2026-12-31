import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";

const borderSpin = keyframes`
  to { transform: rotate(360deg); }
`;

const borderSpinOnce = keyframes`
  0% { opacity: 0; transform: rotate(-60deg); }
  15%, 75% { opacity: 1; }
  100% { opacity: 0; transform: rotate(330deg); }
`;

export const Wrapper = styled.div<{
  isDragging?: boolean;
  isFinished?: boolean;
}>`
  --card-bg: ${({ theme }: { theme: ITheme }) => theme.colorBgPrimary};
  background: var(--card-bg);
  border: 1px solid ${({ theme }: { theme: ITheme }) => theme.colorBorderSubtle};
  border-radius: 1rem;
  padding: 1.1rem 1.2rem;
  cursor: ${(props) => (props.isFinished ? "default" : "grab")};
  opacity: ${(props) => (props.isDragging ? 0.35 : 1)};

  &.is-running {
    border-color: transparent;
  }

  &.is-running,
  &.is-won {
    overflow: hidden;

    &::before {
      content: "";
      position: absolute;
      inset: -100%;
      background: conic-gradient(
        from 0deg,
        transparent 0%,
        var(--ring-color, #3b82f6) 15%,
        var(--ring-light-color, #93c5fd) 30%,
        transparent 45%
      );
      animation: ${borderSpin} 3s linear infinite;
      z-index: 0;
    }

    &::after {
      content: "";
      position: absolute;
      inset: 2px;
      background: var(--card-bg);
      border-radius: 0.8rem;
      z-index: 1;
    }

    .task-title,
    .task-description,
    .task-meta {
      position: relative;
      z-index: 2;
    }

    .task-actions {
      z-index: 2;
    }
  }

  /* the task is done: a green light goes around the card once */
  &.is-won {
    --ring-color: #22c55e;
    --ring-light-color: #bbf7d0;

    &::before {
      animation: ${borderSpinOnce} 0.95s cubic-bezier(0.4, 0, 0.3, 1) both;
    }
  }

  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  flex-shrink: 0; /* a full column scrolls, it must not squeeze the card */
  transition:
    box-shadow 0.2s ease,
    transform 0.15s ease;
  position: relative;

  &:hover {
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.09);
    transform: translateY(-1px);

    .task-title {
      color: var(--color-text-hover);
    }
  }

  .task-title {
    font-size: 1.2rem;
    font-weight: 500;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
    line-height: 1.45;
    word-break: break-word;
    transition: color 0.1s ease;
  }

  .task-description {
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    line-height: 1.5;
    overflow: hidden;
    word-break: break-word;
  }

  .task-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.8rem;
    min-width: 0;
    padding-top: 0.65rem;
    border-top: 1px solid
      color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme.colorBorder} 45%,
        transparent
      );
  }

  .task-meta-left {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .task-meta-line {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    font-size: 1.1rem;

    .task-meta-line-icon {
      width: 1.2rem;
      height: 1.2rem;
      min-width: 1.2rem;
      border-radius: 50%;
      object-fit: cover;
      opacity: 0.8;
      flex-shrink: 0;
    }
  }

  .task-agent,
  .task-due {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .task-agent-link {
    cursor: pointer;
    border-radius: 0.4rem;
    padding: 0.1rem 0.3rem;
    margin: -0.1rem -0.3rem;
    transition: background 0.15s ease;

    &:hover {
      background: ${({ theme }: { theme: ITheme }) => theme.colorBgTag};

      .task-agent {
        color: var(--color-primary);
      }
    }
  }

  .task-age {
    font-size: 1rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    opacity: 0.7;
    letter-spacing: 0.02em;
  }

  .task-meta-right {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 0.4rem;
    flex-shrink: 0;
  }

  .task-source-badge,
  .task-priority-pill {
    display: inline-flex;
    align-items: center;
    padding: 0.2rem 0.6rem;
    border-radius: 10rem;
    font-size: 1rem;
    font-weight: 600;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }

  .task-actions {
    position: absolute;
    top: 0.5rem;
    right: 0.5rem;
    display: flex;
    align-items: center;
    gap: 0.2rem;
    /* a long title fades out behind the icons */
    padding: 0.2rem 0.3rem 0.2rem 2.2rem;
    border-radius: 0.5rem;
    background: linear-gradient(90deg, transparent, var(--card-bg) 2rem);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.12s ease;
  }

  &:hover .task-actions {
    opacity: 1;
    pointer-events: auto;
  }

  &:hover .task-action-btn {
    opacity: 1;
    translate: none;
    transition:
      background 0.15s ease,
      color 0.15s ease,
      opacity 0.16s ease var(--icon-delay, 0s),
      translate 0.24s cubic-bezier(0.2, 1.5, 0.4, 1) var(--icon-delay, 0s);
  }

  .task-action-btn:nth-last-child(2) {
    --icon-delay: 0.035s;
  }

  .task-action-btn:nth-last-child(3) {
    --icon-delay: 0.07s;
  }

  .task-action-btn:nth-last-child(4) {
    --icon-delay: 0.105s;
  }

  .task-action-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    width: 2.3rem;
    height: 2.3rem;
    border-radius: 0.4rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    opacity: 0;
    translate: 1rem 0;
    transition:
      opacity 0.12s ease,
      translate 0.12s ease;
    outline: none;

    svg {
      width: 1.2rem;
      height: 1.2rem;
    }

    .icon-copy,
    .icon-reload,
    .icon-play {
      width: 1.1rem;
      height: 1.1rem;
    }

    .icon-pause {
      width: 1.3rem;
      height: 1.3rem;
    }

    .icon-trash {
      width: 1.4rem;
      height: 1.4rem;
    }

    &:hover {
      background: ${({ theme }: { theme: ITheme }) => theme.colorBgUserMessage};
      color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary);
    }
  }

  .task-delete:hover {
    color: var(--color-error);
    background: color-mix(in srgb, var(--color-error) 12%, transparent);
  }

  .task-pin--active {
    color: var(--color-primary);

    svg {
      fill: var(--color-primary);
    }
  }
`;
