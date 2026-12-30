import styled from "styled-components";
import { Wrapper } from "../style";
import { Wrapper as ItemWrapper } from "../ToolItem/style";

export const SkeletonWrapper = styled(Wrapper)`
  pointer-events: none;
`;

export const ToolWrapper = styled(ItemWrapper)`
  .name {
    width: 30%;
    margin: 0.2rem 0 0.5rem;
  }

  .description {
    width: 75%;
    height: 1.1rem;
    margin: 0.1rem 0;
  }

  .switch {
    width: 2.8rem;
    height: 1.6rem;
    border-radius: 1rem;
  }
`;
