import styled from "styled-components";

const IconWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 1.2rem;

  .icon {
    cursor: pointer;
    display: flex;
    align-items: center;

    &:hover svg {
      fill: var(--color-primary);
    }

    svg {
      width: 1.6rem;
      height: 1.6rem;
    }
  }
`;

const ExpandRowWrapper = styled.div`
  padding: 1rem 2rem;

  .step-label {
    font-size: 1.2rem;
    margin-bottom: 0.5rem;
  }
`;

export { IconWrapper, ExpandRowWrapper };
