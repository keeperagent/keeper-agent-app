import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  display: flex;
  width: 100%;
  height: 100%;

  .candle {
    flex: 1;
    position: relative;
  }

  .wick {
    position: absolute;
    left: 50%;
    width: 1px;
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  }

  .body {
    position: absolute;
    left: 20%;
    width: 60%;
    border-radius: 0.2rem;
  }
`;

export { Wrapper };
