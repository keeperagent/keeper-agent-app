import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.button`
  width: 2.2rem;
  height: 2.2rem;
  padding: 0;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  cursor: pointer;
  border: none;
  border-radius: 0.6rem;
  background: transparent;

  &:hover {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    background: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 10%,
      transparent
    );
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-light);
  }
`;

export { Wrapper };
