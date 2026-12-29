import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div<{ $isOpen: boolean }>`
  display: grid;
  grid-template-rows: ${({ $isOpen }) => ($isOpen ? "1fr" : "0fr")};
  margin-top: ${({ $isOpen }) => ($isOpen ? "0.7rem" : 0)};
  opacity: ${({ $isOpen }) => ($isOpen ? 1 : 0)};
  transition:
    grid-template-rows 0.2s ease,
    margin-top 0.2s ease,
    opacity 0.2s ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

  .stats-text {
    min-height: 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 1.05rem;
    text-transform: lowercase;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .count {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }
`;

export { Wrapper };
