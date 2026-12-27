import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  margin-bottom: 2rem;
  margin-top: var(--margin-top);
  max-height: 60rem;
  overflow-y: auto;
  scrollbar-gutter: stable;
  margin-right: -1.5rem;
  padding-right: 1rem;
`;

const Connector = styled.div`
  width: 2px;
  height: 1.2rem;
  margin: 0 auto;
  background-color: ${({ theme }: { theme: ITheme }) =>
    theme?.colorTextSecondary};
  opacity: 0.4;
  position: relative;

  &::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: 0;
    transform: translateX(-50%);
    width: 0;
    height: 0;
    border-left: 0.35rem solid transparent;
    border-right: 0.35rem solid transparent;
    border-top: 0.5rem solid
      ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

export { Wrapper, Connector };
