import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";
import { Wrapper as StatWrapper } from "@/component/StatCards/style";

const pulse = keyframes`
  from {
    box-shadow: 0 0 0 0 rgba(127, 200, 169, 0.5);
  }

  to {
    box-shadow: 0 0 0 0.5rem rgba(127, 200, 169, 0);
  }
`;

// one panel with thin lines between the items
const Wrapper = styled(StatWrapper)`
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0;
  margin: 0 0 2.4rem 0;
  border: 0.5px solid ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  border-radius: 1rem;
  overflow: hidden;

  .item {
    min-width: 0;
    min-height: 10rem;
    padding: 1.2rem 1.4rem;
    display: flex;
    flex-direction: column;
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme.colorBgSecondary};
  }

  .item + .item {
    border-left: 0.5px solid
      ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  }

  // 3 items on the first row, 2 on the second
  @media (max-width: 1200px) {
    grid-template-columns: repeat(6, minmax(0, 1fr));

    .item {
      grid-column: span 2;
    }

    .item:nth-child(n + 4) {
      grid-column: span 3;
      border-top: 0.5px solid
        ${({ theme }: { theme: ITheme }) => theme.colorBorder};
    }

    .item:nth-child(4) {
      border-left: none;
    }
  }

  .type-count {
    min-width: 0;
    font-size: 1.2rem;
    line-height: 1.8rem;
    font-weight: 400;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  // only the name is cut, the time after it always shows
  .longest-run {
    display: flex;
    gap: 0.6rem;
  }

  .longest-run span {
    flex-shrink: 0;
  }

  .longest-run .run-name {
    flex-shrink: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .live {
    display: inline-block;
    width: 0.6rem;
    height: 0.6rem;
    margin-left: 0.8rem;
    border-radius: 50%;
    background-color: var(--color-success);
    animation: ${pulse} 1.6s ease-out infinite;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }
`;

export { Wrapper };
