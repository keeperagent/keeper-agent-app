import styled from "styled-components";

const Wrapper = styled.div`
  margin-top: 2rem;

  .encrypt-key-row {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
`;

const OptionWrapper = styled.div`
  padding-bottom: 0.5rem;

  .name {
    font-size: 1.3rem;
    font-weight: 500;
  }

  .description {
    font-size: 1.1rem;
    font-weight: 300;
  }
`;

export { Wrapper, OptionWrapper };
