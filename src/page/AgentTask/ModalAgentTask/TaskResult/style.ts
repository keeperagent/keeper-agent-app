import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { markdownStyles } from "@/style/markdown";

export const ResultBody = styled.div`
  max-height: 40rem;
  overflow-y: auto;
  margin-right: -1rem;
  padding-right: 1rem;
  padding-bottom: 1.5rem;
  font-size: 1.3rem;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  ${markdownStyles}

  > pre {
    margin: 0;
  }

  .markdown-content > :last-child {
    margin-bottom: 0;
  }
`;
