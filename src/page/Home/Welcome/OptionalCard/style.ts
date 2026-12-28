import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { cardBaseStyle } from "@/style/card";

const Wrapper = styled.div`
  ${cardBaseStyle}
  padding: 1.4rem 1.6rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;

  .title {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    font-size: 1.3rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .description {
    margin: 0.6rem 0 1.2rem;
    font-size: 1.2rem;
    line-height: 1.5;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .button,
  .done {
    margin-top: auto;
  }

  .done {
    min-height: 2.4rem;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.2rem;
    color: var(--color-success);
  }
`;

export { Wrapper };
