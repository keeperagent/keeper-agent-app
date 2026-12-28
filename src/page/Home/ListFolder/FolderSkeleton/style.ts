import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  display: flex;
  padding: 1.2rem 1rem;
  border-radius: var(--border-radius);
  background-color: ${({ theme }: { theme: ITheme }) => theme?.colorBgTag};
  border: 0.5px solid transparent;

  &.dark-mode {
    border: 0.5px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  }

  .icon {
    flex-shrink: 0;
    width: 3.5rem;
    height: 3.5rem;
    margin-right: 0.8rem;
  }

  .detail {
    flex-grow: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .name {
    width: 60%;
  }

  .last-edit {
    width: 40%;
    height: 1.1rem;
  }
`;

export { Wrapper };
