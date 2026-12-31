import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  padding-bottom: 0.6rem;
  background: var(--color-bg-primary);

  .view-all {
    margin: 0.2rem 0.6rem 0;
    padding: 0.6rem 1rem;
    font-size: 1.2rem;
    color: var(--color-primary-light);
    cursor: pointer;
    border: none;
    border-radius: 0.6rem;
    background: transparent;

    &:hover {
      background: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 5%,
        transparent
      );
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary-light);
    }
  }
`;

export { Wrapper };
