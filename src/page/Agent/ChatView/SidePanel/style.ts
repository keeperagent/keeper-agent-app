import styled, { css, keyframes } from "styled-components";
import { calmScrollbar } from "@/style/scrollbar";
import { ITheme } from "@/style/theme";

const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
`;

const popoverStyle = css`
  width: 27rem;
  height: auto;
  max-height: min(72rem, calc(100vh - 16rem));
  padding: 0.4rem 1.6rem 0.4rem 0.8rem;
  border-left: none;

  .section.trade {
    flex: 0 1 auto;
  }

  .list-trade {
    flex: 0 1 auto;
  }
`;

const Wrapper = styled.div<{ $isInPopover: boolean }>`
  width: 26.6rem;
  height: 100%;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  padding: 1.5rem 1.6rem 1.5rem 2rem;
  overflow-x: hidden;
  overflow-y: auto;
  border-left: 1px solid
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};

  .section {
    flex-shrink: 0;
  }

  .section.trade {
    flex: 1 1 0;
    min-height: 18rem;
    display: flex;
    flex-direction: column;
  }

  .list-trade {
    position: relative;
    flex: 1;
    min-height: 0;
    margin: 0 -1.6rem 0 -0.8rem;
    padding-right: 0.3rem;
    overflow-y: auto;
    ${calmScrollbar}
  }

  .section + .section {
    margin-top: 2rem;
    padding-top: 2rem;
    border-top: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  }

  .title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1rem;
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .view-all {
    flex-shrink: 0;
    padding: 0;
    border: none;
    background: transparent;
    font-size: 1.1rem;
    color: inherit;
    cursor: pointer;
    transition: color 0.15s ease;

    &:hover {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary-light);
      outline-offset: 2px;
    }
  }

  .total {
    margin-bottom: 1rem;
    font-size: 2.2rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }

  .total:has(+ .wallet-count) {
    margin-bottom: 0.2rem;
  }

  .wallet-count {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1rem;
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    font-variant-numeric: tabular-nums;
  }

  .failed-count::before {
    content: "·";
    margin-right: 0.5rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .failed-count {
    margin-left: 0.5rem;
    color: var(--color-error);
  }

  .reload {
    display: flex;
    padding: 0;
    border: none;
    background: transparent;
    color: inherit;
    cursor: pointer;
    transition: color 0.15s ease;

    &:hover {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }

    &.loading {
      cursor: default;
      animation: ${spin} 1s linear infinite;
    }
  }

  .row {
    padding: 0.8rem 0;
  }

  .section > .row:last-child:not(.link) {
    padding-bottom: 0;
  }

  .list-token {
    position: relative;
  }

  .trade-item {
    border-radius: 0.8rem;
  }

  .trade-item .row {
    padding: 0.8rem;
  }

  .row.link {
    padding: 0.8rem;
    border-radius: 0.8rem;
    cursor: pointer;
    transition: background 0.15s ease;

    .open {
      display: none;
    }

    &.active {
      background: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
    }

    &:hover {
      background: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};

      .time {
        display: none;
      }

      .open {
        display: inline;
      }
    }
  }

  .row.token {
    margin: 0 -0.8rem;
    padding: 0.8rem;
  }

  .line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};

    & + .note {
      margin-top: 0.3rem;
    }

    &.note {
      font-size: 1.1rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }
  }

  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .pair {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .symbol {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .arrow {
    flex-shrink: 0;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .check {
    margin-left: 0.8rem;
    font-size: 1.2rem;
    color: var(--color-success);
  }

  .amount {
    margin-left: 0.8rem;
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .value {
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }

  ${({ $isInPopover }) => $isInPopover && popoverStyle}
`;

export { Wrapper };
