import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const PanelWrapper = styled.div`
  height: 100%;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background-color: ${({ theme }: { theme: ITheme }) => theme?.colorBgPrimary};

  .panel-header {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding: 0.6rem 0.8rem 0 2.2rem;
  }

  .panel-close {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};

    &:hover {
      color: ${({ theme }: { theme: ITheme }) =>
        theme?.colorTextPrimary} !important;
    }
  }

  .panel-body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    overflow: hidden;
    padding: 0.6rem 2.2rem 1.4rem;
  }

  .usage {
    display: flex;
    margin-top: -0.4rem;
  }

  .conversation {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    margin-right: -2.2rem;
    padding-right: 2.2rem;
  }
`;
