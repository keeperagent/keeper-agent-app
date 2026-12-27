import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  width: 100%;

  .heading {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: var(--margin-right);
    margin-bottom: 1.6rem;
  }

  .cell-sub-label {
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    margin-top: 0.2rem;
  }
`;

export { Wrapper };
