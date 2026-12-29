import styled from "styled-components";

const FormWrapper = styled.div`
  .list-column {
    margin-bottom: 2rem;
    display: flex;
    justify-content: space-between;
    overflow-x: scroll;
    padding: 0 0 2rem 0;

    & > * {
      flex-shrink: 0;
    }
  }

  .preview {
    display: flex;
    justify-content: space-between;
    margin-bottom: 1.5rem;
    overflow: hidden;
  }

  .help {
    margin-bottom: var(--margin-bottom);
  }
`;

const HelpWrapper = styled.div`
  font-size: 1.1rem;
  display: flex;
  align-items: center;

  .key {
    margin-left: 0.3rem;
    margin-right: 0.3rem;
    color: var(--color-error);
    font-weight: 500;
    background-color: var(--color-border);
    padding: 0.3rem 1rem;
    border-radius: 0.3rem;
    font-size: 1rem;
  }
`;

export { FormWrapper, HelpWrapper };
