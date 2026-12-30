import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const LogBody = styled.div`
  max-height: 40rem;
  overflow-y: auto;
  margin-right: -1rem;
  padding-right: 1rem;
  padding-bottom: 1.5rem;

  .ant-collapse {
    border: 1px solid ${({ theme }: { theme: ITheme }) => theme.colorBorder} !important;
    border-radius: 0.8rem !important;
  }

  .ant-collapse > .ant-collapse-item {
    border-bottom: none !important;
  }

  .ant-collapse > .ant-collapse-item > .ant-collapse-header {
    border-radius: 0.8rem !important;
  }

  .ant-collapse-body {
    padding: 0 !important;
  }
`;
