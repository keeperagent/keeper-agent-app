import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";
import { calmScrollbar } from "@/style/scrollbar";

const blink = keyframes`
  50% { opacity: 0.3; }
`;

export const Wrapper = styled.div`
  max-width: 48rem;
  margin-top: 0.4rem;
  padding: 1rem 1.2rem;
  border: 1px solid
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  border-radius: 0.8rem;
  font-size: 1.15rem;
  font-variant-numeric: tabular-nums;
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};

  .top {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }

  .side {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .bar {
    display: flex;
    height: 0.5rem;
    margin: 0.8rem 0;
    overflow: hidden;
    border-radius: 1rem;
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  }

  .part {
    transition: width 0.4s ease-out;
  }

  .part,
  .dot {
    background: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};

    &.done {
      background: var(--color-success);
    }

    &.failed {
      background: var(--color-error);
    }

    &.skipped {
      background: var(--color-yellow);
    }

    &.waiting {
      opacity: 0.4;
    }

    &.running {
      background: var(--color-primary-light);
      animation: ${blink} 1.2s ease-in-out infinite;
    }
  }

  .dot {
    flex-shrink: 0;
    width: 0.6rem;
    height: 0.6rem;
    border-radius: 50%;
  }

  .bottom {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem 1.4rem;
  }

  .count {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  .toggle {
    margin-left: auto;
    padding: 0;
    border: none;
    background: transparent;
    font-size: inherit;
    color: inherit;
    cursor: pointer;
    transition: color 0.15s ease;

    &:hover {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }
  }

  .list-wallet {
    max-height: 22rem;
    margin: 0.8rem -0.6rem 0;
    padding-top: 0.6rem;
    overflow-y: auto;
    border-top: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
    ${calmScrollbar}
  }

  .wallet {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 0.4rem 0.6rem;
    border-radius: 0.6rem;

    &.link {
      cursor: pointer;

      &:hover {
        background: ${({ theme }: { theme: ITheme }) =>
          theme?.colorBorderSubtle};
      }
    }
  }

  .address {
    flex-shrink: 0;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }

  .note {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;
