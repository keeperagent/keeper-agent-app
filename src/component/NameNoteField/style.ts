import styled from "styled-components";

const Wrapper = styled.div<{ $isStacked: boolean }>`
  display: grid;
  grid-template-columns: ${({ $isStacked }) =>
    $isStacked ? "1fr" : "1fr 1fr"};
  gap: 0 1.6rem;

  /* 2 lines, and grows with the text up to 3 lines */
  textarea.ant-input {
    field-sizing: content;
    min-height: 5.3rem;
    max-height: 7.1rem;
    padding-top: 0.75rem;
    padding-bottom: 0.75rem;
    line-height: 1.8rem;
    resize: none;
  }
`;

export { Wrapper };
