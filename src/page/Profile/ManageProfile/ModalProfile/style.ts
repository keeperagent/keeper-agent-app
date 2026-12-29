import styled from "styled-components";
import { ITheme } from "@/style/theme";

const ModalWrapper = styled.div`
  .chart {
    margin-bottom: 2rem;
    border: 1px dashed ${({ theme }: { theme: ITheme }) => theme.colorBorder};
    padding: 0.5rem;
    border-radius: 5px;
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme.colorBgSecondary};
  }

  .list-percent {
    display: flex;
    gap: 1rem;
    margin: 1.2rem 0 1.5rem;

    .percent {
      flex: 1;
      padding: 0.8rem 0;
      border: 1px solid transparent;
      border-radius: var(--border-radius);
      background-color: ${({ theme }: { theme: ITheme }) => theme.colorBgTag};
      color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
      font-family: inherit;
      font-size: 1.2rem;
      font-weight: 500;
      cursor: pointer;
      transition: border-color 0.2s ease-in-out;

      &:hover,
      &.active {
        border-color: var(--color-primary);
      }
    }
  }
`;

const FooterWrapper = styled.div`
  margin: 0 -0.8rem;
`;

export { FooterWrapper, ModalWrapper };
