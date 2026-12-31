import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const Wrapper = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-size: 1.4rem;
  box-sizing: border-box;
  gap: 1.6rem;
  padding: 0.9rem 1.6rem 1.6rem 1.6rem;

  .board {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(5, minmax(24rem, 1fr));
    gap: 1.2rem;
    overflow-x: auto;
    overflow-y: hidden;
    padding-bottom: 0.6rem;

    &::-webkit-scrollbar {
      height: 0.5rem;
    }

    &::-webkit-scrollbar-track {
      background: ${({ theme }: { theme: ITheme }) =>
        theme.scrollBarTrackColor};
      border-radius: 10rem;
    }

    &::-webkit-scrollbar-thumb {
      background: ${({ theme }: { theme: ITheme }) =>
        theme.scrollBarThumbColor};
      border-radius: 10rem;
    }
  }
`;
