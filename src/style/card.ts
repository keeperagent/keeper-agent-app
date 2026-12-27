import { css } from "styled-components";
import { ITheme } from "@/style/theme";

export const cardBaseStyle = css`
  border-radius: 1.4rem;
  border: 1px solid ${({ theme }: { theme: ITheme }) => theme.colorBorderSubtle};
  background-color: ${({ theme }: { theme: ITheme }) => theme.colorBgStatistic};
`;

export const cardStyle = css`
  ${cardBaseStyle}
  transition: border-color 0.2s ease-in-out;

  &:hover {
    border-color: ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  }
`;
