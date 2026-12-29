import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  flex-shrink: 0;
  margin-top: 0.8rem;
  padding: 0.8rem 0.8rem 0;
  border-top: 1px solid
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  font-size: 1.1rem;
  text-transform: lowercase;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
`;

export { Wrapper };
