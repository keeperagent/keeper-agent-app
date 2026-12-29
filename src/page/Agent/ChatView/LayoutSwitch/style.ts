import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  margin-left: auto;
  flex-shrink: 0;

  .layout-icon {
    display: flex;
    justify-content: center;
    align-items: center;
    height: 100%;

    svg {
      width: 1.5rem;
      height: 1.5rem;
      fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }
  }
`;

export { Wrapper };
