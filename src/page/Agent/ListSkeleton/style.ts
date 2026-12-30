import styled from "styled-components";
import { Wrapper as ManagerWrapper } from "../McpServerManager/style";
import { Wrapper as ItemWrapper } from "../McpServerManager/McpServerItem/style";

export const ListWrapper = styled(ManagerWrapper)`
  pointer-events: none;
`;

export const CardWrapper = styled(ItemWrapper)`
  pointer-events: none;

  .switch {
    width: 2.8rem;
    height: 1.6rem;
    border-radius: 1rem;
  }

  .name {
    height: 1.6rem;
    margin: 0.2rem 0;
  }

  .line {
    height: 1.1rem;
    margin: 0.2rem 0;
  }

  .command {
    height: 3.4rem;
    margin-top: 0.8rem;
  }

  .status {
    width: 9rem;
    margin-top: 0.4rem;
  }

  .updated {
    width: 12rem;
  }

  .button {
    width: 5rem;
    height: 2.6rem;
    border-radius: 0.8rem;
  }
`;
