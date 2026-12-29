import styled from "styled-components";
import { ITheme } from "@/style/theme";

/* the same look as the cards of the side panels (SectionCard) */
const Wrapper = styled.div`
  margin: var(--margin-bottom-large) 0;
  border: 1px solid
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  border-radius: 1.2rem;
  background: ${({ theme }: { theme: ITheme }) => theme?.colorBgHistoryBody};

  transition:
    border-color 0.2s ease,
    background 0.2s ease;

  /* the switch is on: a soft purple card */
  &:has(.ant-switch-checked) {
    border-color: color-mix(in srgb, var(--color-primary) 50%, transparent);
    background: color-mix(in srgb, var(--color-primary) 10%, transparent);
  }

  /* the space is inside the row, so a click anywhere on the card works */
  & > label {
    margin-bottom: 0;
    padding: 1.4rem 1.6rem;
  }

  & > .body {
    padding: 0 1.6rem;
  }
`;

export { Wrapper };
