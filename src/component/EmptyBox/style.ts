import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 5rem 2rem;
  text-align: center;
  border: 1px dashed ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  border-radius: 1.4rem;
  background-color: ${({ theme }: { theme: ITheme }) => theme.colorBgStatistic};

  .icon {
    width: 4.8rem;
    height: 4.8rem;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 1.6rem;
    border-radius: 1.2rem;
    background-color: rgba(133, 122, 233, 0.15);

    svg {
      width: 2.2rem;
      height: 2.2rem;
      fill: ${({ theme }: { theme: ITheme }) => theme.colorPrimaryLight};
    }
  }

  .title {
    max-width: 100%;
    font-size: 1.6rem;
    font-weight: 600;
    overflow-wrap: anywhere;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .description {
    max-width: 48rem;
    margin: 0.8rem 0 2.4rem;
    font-size: 1.3rem;
    line-height: 2rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }
`;

export { Wrapper };
