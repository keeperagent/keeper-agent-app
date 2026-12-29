import styled, { css } from "styled-components";

const whiteInput = css`
  .ant-form-item .password-field .input-password {
    background-color: var(--color-white) !important;
  }
`;

const Wrapper = styled.div<{ $isLightMode: boolean }>`
  .ant-form-item .ant-form-item {
    margin-bottom: 0 !important;
  }

  ${({ $isLightMode }) => $isLightMode && whiteInput}
`;

export { Wrapper };
