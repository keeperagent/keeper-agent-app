import styled from "styled-components";
import { LinkHoverWrapper } from "../style";

const CardViewWrapper = styled.div`
  width: 100%;

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(29rem, 1fr));
    gap: 1.6rem;
  }

  .pagination {
    margin: 5rem 0 5rem 0;
    justify-content: flex-end;
  }
`;

const ViewIconWrapper = styled.span`
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;

  svg {
    width: 1.5rem;
    height: 1.5rem;
    min-width: 1.5rem;
    min-height: 1.5rem;
  }
`;

const NameWrapper = styled(LinkHoverWrapper)`
  .name,
  .note {
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

export { CardViewWrapper, ViewIconWrapper, NameWrapper };
