import { css } from "styled-components";
import { ITheme } from "@/style/theme";

// no track, and the scrollbar shows only when the mouse is over the scrolling part.
// Its place is always free, so the content doesn't move
export const calmScrollbar = css`
  scrollbar-gutter: stable;

  &::-webkit-scrollbar-track {
    background: transparent !important;
  }

  &::-webkit-scrollbar-thumb {
    background: transparent !important;
    border-radius: 1rem !important;
  }

  &:hover::-webkit-scrollbar-thumb,
  &::-webkit-scrollbar-thumb:active {
    background: ${({ theme }: { theme: ITheme }) =>
      theme?.scrollBarThumbColor} !important;
  }
`;
