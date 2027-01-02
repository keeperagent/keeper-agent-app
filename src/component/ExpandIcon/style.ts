import styled from "styled-components";

const ExpandIconWrapper = styled.div`
  cursor: pointer;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 2rem;
  width: 100%;
  overflow: hidden;

  svg {
    height: 1.5rem;
    width: 1.5rem;
    min-width: 1.5rem;
    min-height: 1.5rem;
    transform: rotate(-90deg);
    transition: transform 0.2s ease;
  }

  &.expanded svg {
    transform: rotate(0deg);
  }
`;

export { ExpandIconWrapper };
