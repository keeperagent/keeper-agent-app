import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { agentCardStyles } from "../cardStyle";

export const ProposalCardWrapper = styled.div`
  ${agentCardStyles}

  .counts {
    display: flex;
    gap: 0.5rem;
    font-size: 1.15rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .added,
  .changed,
  .removed {
    font-weight: 600;
  }

  .added {
    color: var(--color-success);
  }

  .changed {
    color: var(--color-text-hover);
  }

  .removed {
    color: var(--color-error);
  }

  .card-body {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    font-size: 1.2rem;
    line-height: 1.5;

    &:empty {
      display: none;
    }
  }

  .row {
    display: flex;
    gap: 0.6rem;
  }

  .mark {
    width: 1.8rem;
    flex-shrink: 0;
    text-align: center;
  }

  .row-text {
    min-width: 0;
    word-break: break-word;
  }

  .muted {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .needs-input .mark {
    font-weight: 600;
    color: var(--color-text-hover);
  }

  .card-footer {
    display: flex;
    justify-content: flex-end;
    gap: 1rem;
    padding: 0.8rem 1.2rem;
    border-top: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  }
`;
