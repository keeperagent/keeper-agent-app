import styled from "styled-components";

const ModalWrapper = styled.div`
  margin-top: var(--margin-top);

  .ant-form-item-extra {
    margin-top: 0.4rem;
    font-size: 1.1rem;
    line-height: 1.5;
  }
`;

const FormLabelWrapper = styled.div`
  display: flex;
  align-items: center;
  white-space: nowrap;

  .text {
    margin-right: 0.5rem;
  }
`;

export { ModalWrapper, FormLabelWrapper };
