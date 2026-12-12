import styled from "styled-components";

const Wrapper = styled.div`
  margin-top: 2rem;

  .info-form {
    margin-bottom: 2rem;

    .ant-form-item {
      margin-bottom: 1rem;
    }
  }

  .on-step-failure {
    margin-bottom: 2rem;

    .label {
      font-size: 1.2rem;
      font-weight: 500;
      margin-bottom: 0.5rem;
    }
  }

  .mental-model-hint {
    font-size: 1.1rem;
    color: var(--color-text-secondary);
    margin-bottom: 1rem;
  }
`;

export { Wrapper };
