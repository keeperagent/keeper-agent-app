import styled from "styled-components";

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

export { CardViewWrapper, ViewIconWrapper };
