import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const Wrapper = styled.div`
  margin-top: 1.6rem;

  .history-title {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.4rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
    margin-bottom: 1rem;
  }

  .history-duration {
    font-size: 1.1rem;
    font-weight: 400;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    margin-left: auto;
  }

  .history-entry {
    display: flex;
    gap: 1rem;
  }

  .history-line-col {
    position: relative;
    display: flex;
    justify-content: center;
    width: 1rem;
    flex-shrink: 0;
  }

  .history-dot {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    background: var(--dot-color, #94a3b8);
    flex-shrink: 0;
    margin-top: 0.6rem;
    z-index: 1;
  }

  .history-connector {
    position: absolute;
    top: 1rem;
    bottom: -1rem;
    width: 1px;
    background: ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  }

  .history-body {
    flex: 1;
    padding-bottom: 1.4rem;
  }

  .history-row {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    line-height: 2rem;
  }

  .history-label {
    min-width: 7.2rem;
    font-size: 1.2rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .history-actor {
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .history-time {
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    opacity: 0.5;
    margin-left: auto;
  }

  .history-message {
    margin-top: 0.3rem;
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    opacity: 0.7;
    word-break: break-word;
  }
`;
