import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 1.6rem;
  padding: 0.5rem 0.8rem;

  .summary {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .list-button {
    display: flex;
    flex-shrink: 0;
    gap: 1rem;
  }
`;

export { Wrapper };
