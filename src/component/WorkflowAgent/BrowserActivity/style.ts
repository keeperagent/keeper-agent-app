import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { agentCardStyles } from "../cardStyle";

export const BrowserActivityWrapper = styled.div`
  ${agentCardStyles}
  font-size: 1.2rem;

  .card-body {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .url {
    padding: 0.4rem 1rem;
    border-radius: 0.6rem;
    font-family: monospace;
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBgSecondary};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .hint {
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .pick {
    padding: 0.8rem 1rem;
    border-left: 3px solid var(--color-text-hover);
    border-radius: 0.4rem;
    background: color-mix(in srgb, var(--color-text-hover) 10%, transparent);
  }

  .steps-scroll {
    display: flex;
    flex-direction: column-reverse;
    max-height: 24rem;
    overflow-y: auto;
  }

  .steps {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    line-height: 1.5;
  }

  .step {
    display: flex;
    gap: 0.6rem;
  }

  .step-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .step-reason {
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: default;
  }

  .state {
    width: 1.4rem;
    flex-shrink: 0;
    text-align: center;
    font-weight: 600;
    color: var(--color-success);
  }

  .step.failed .state {
    color: var(--color-error);
  }

  .step.skipped,
  .step.skipped .state {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;
