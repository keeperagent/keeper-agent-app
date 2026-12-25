// The agent's interaction cards (questions, plan)
import { css } from "styled-components";
import { ITheme } from "@/style/theme";

export const agentCardStyles = css`
  border: 2px dashed ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  border-radius: var(--border-radius);
  background: ${({ theme }: { theme: ITheme }) => theme?.colorBgPrimary};
  overflow: hidden;

  .card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.6rem;
    padding: 0.8rem 1.2rem;
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBgSecondary};
    border-bottom: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  }

  .card-title {
    font-size: 1.3rem;
    font-weight: 600;
    line-height: 1.4;
    color: var(--color-text-hover);
  }

  .card-body {
    padding: 1rem 1.2rem;
  }
`;
