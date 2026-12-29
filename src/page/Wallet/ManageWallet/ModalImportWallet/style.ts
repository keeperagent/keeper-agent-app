import styled from "styled-components";

const ModalWrapper = styled.div`
  margin-top: var(--margin-top);
  margin-bottom: var(--margin-bottom-large);
`;

const OptionWrapper = styled.div`
  padding-bottom: 0.5rem;

  &:hover {
    .name {
      color: var(--color-text-hover);
    }
  }

  .name {
    font-size: 1.3rem;
    font-weight: 500;
  }

  .description {
    font-size: 1rem;
    font-weight: 300;
  }
`;

export { ModalWrapper, OptionWrapper };
