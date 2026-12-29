import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.section`
  .group-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1.2rem;
    margin-bottom: 1.6rem;
  }

  .group-title {
    font-size: 1.4rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }

  .group-description {
    margin-top: 0.2rem;
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .ant-form-item .ant-form-item {
    margin-bottom: 0 !important;
  }

  .button {
    display: flex;
    justify-content: flex-end;
  }
`;

export { Wrapper };
