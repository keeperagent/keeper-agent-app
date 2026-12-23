import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { agentCardStyles } from "../cardStyle";

export const PlanCardWrapper = styled.div`
  ${agentCardStyles}

  .count {
    font-size: 1.15rem;
    opacity: 0.7;
  }

  .section {
    margin-bottom: 0.6rem;
  }

  .section-title {
    font-weight: 500;
  }

  .step {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    padding-left: 1rem;
    font-size: 1.2rem;
  }

  .extra {
    font-size: 1.2rem;
    margin-bottom: 0.6rem;
  }

  .label {
    font-weight: 500;
  }

  .risks {
    padding: 0.8rem 1.2rem;
    font-size: 1.2rem;
    border-top: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  }

  .plan-scroll {
    max-height: 45vh;
    overflow-y: auto;
  }

  .card-footer {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 1rem;
    padding: 0.8rem 1.2rem;
    border-top: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  }
`;
