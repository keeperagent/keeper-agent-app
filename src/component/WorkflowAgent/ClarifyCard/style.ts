import styled from "styled-components";
import { markdownStyles } from "@/style/markdown";
import { agentCardStyles } from "../cardStyle";

export const ClarifyCardWrapper = styled.div`
  ${agentCardStyles}

  .markdown-content {
    ${markdownStyles}
    font-size: 1.25rem;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
  }
`;
