import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  width: 100%;
  flex-shrink: 0;
  margin-bottom: 2.4rem;
  padding: 1rem 1.4rem;
  border: 0.5px solid ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  border-radius: 1rem;
  background-color: ${({ theme }: { theme: ITheme }) => theme.colorBgSecondary};

  .header {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin-bottom: 0.8rem;
    font-size: 1.1rem;
    line-height: 2rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .count {
    padding: 0 0.7rem;
    border-radius: 0.9rem;
    line-height: 1.8rem;
    letter-spacing: normal;
    color: var(--color-error);
    background-color: rgba(255, 103, 103, 0.14);
  }

  // 5 rows, the rest scrolls
  .list {
    max-height: 18.4rem;
    overflow-y: auto;
    // keeps the scrollbar away from the time text
    margin-right: -1rem;
    padding-right: 1rem;
  }

  .row {
    width: 100%;
    height: 3.6rem;
    display: grid;
    grid-template-columns:
      minmax(0, 2.5fr) 9rem minmax(0, 1.5fr) minmax(0, 4fr)
      12rem;
    align-items: center;
    gap: 1.6rem;
    padding: 0;
    border: none;
    background: none;
    font-family: inherit;
    font-size: 1.2rem;
    text-align: left;
    cursor: pointer;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .row + .row {
    border-top: 0.5px solid
      ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  }

  .row span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .row .name {
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .row:hover .name {
    color: var(--color-text-hover);
  }

  .row .error {
    color: var(--color-error);
  }

  .row .time {
    text-align: right;
  }
`;

export { Wrapper };
