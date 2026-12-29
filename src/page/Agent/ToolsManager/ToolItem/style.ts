import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { cardStyle } from "@/style/card";

export const Wrapper = styled.label<{ $isLocked: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.6rem;
  padding: 1rem 1.6rem;
  cursor: ${({ $isLocked }) => ($isLocked ? "default" : "pointer")};
  ${cardStyle}

  .tool-info {
    flex: 1;
    min-width: 0;
  }

  .tool-name {
    font-size: 1.3rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    margin-bottom: 0.3rem;
  }

  &.disabled .tool-name {
    color: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 80%,
      ${({ theme }: { theme: ITheme }) => theme?.colorBgStatistic}
    );
  }

  &:hover .tool-name {
    color: var(--color-text-hover);
  }

  .tool-description {
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;
