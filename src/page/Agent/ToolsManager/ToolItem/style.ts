import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { cardStyle } from "@/style/card";

export const Wrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.6rem;
  padding: 1rem 1.6rem;
  ${cardStyle}

  &:hover {
    .tool-name {
      color: var(--color-text-hover);
    }
  }

  &.disabled {
    opacity: 0.5;
  }

  .tool-info {
    flex: 1;
    min-width: 0;
  }

  .tool-name {
    font-size: 1.4rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    margin-bottom: 0.3rem;
  }

  .tool-description {
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;
