import styled from "styled-components";
import { Wrapper } from "../style";
import { Wrapper as ProfileCardWrapper } from "../AgentProfileCard/style";

export const PageWrapper = styled(Wrapper)`
  pointer-events: none;
`;

export const CardWrapper = styled(ProfileCardWrapper)`
  pointer-events: none;

  .name {
    height: 1.6rem;
    margin: 0.3rem 0;
  }

  .status {
    width: 6rem;
  }

  .provider {
    width: 18rem;
    height: 2.8rem;
    border-radius: 2rem;
    margin-bottom: 1.2rem;
  }

  .description {
    height: 1.2rem;
    margin: 0.3rem 0 0.6rem;
  }

  .item-stats {
    margin-top: 1.5rem;
  }

  .stat {
    width: 6rem;
    height: 3.2rem;
  }

  .updated {
    width: 12rem;
    height: 1.1rem;
  }

  .button {
    width: 5rem;
    height: 2.6rem;
    border-radius: 0.8rem;
  }
`;
