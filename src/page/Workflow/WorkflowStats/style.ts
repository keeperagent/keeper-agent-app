import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { cardBaseStyle } from "@/style/card";

const Wrapper = styled.div`
  width: 100%;
  align-self: stretch;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 50rem));
  gap: 1.6rem;
  margin: 1.6rem 0;
  flex-shrink: 0;

  @media (max-width: 1200px) {
    grid-template-columns: repeat(2, minmax(0, 50rem));
  }

  .card {
    ${cardBaseStyle}
    min-height: 10rem;
    padding: 1.2rem 1.4rem;
    display: flex;
    flex-direction: column;
    text-align: left;
  }

  .label {
    display: flex;
    justify-content: space-between;
    gap: 0.8rem;
    font-size: 1rem;
    line-height: 1.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .label span + span {
    font-size: 1.2rem;
    font-weight: 400;
    text-transform: none;
    letter-spacing: normal;
  }

  .label .waiting {
    padding: 0;
    border: none;
    background: none;
    font-family: inherit;
    font-size: 1.2rem;
    color: inherit;
    font-weight: 400;
    cursor: pointer;

    &:hover {
      color: var(--color-text-hover);
    }
  }

  .value {
    margin-top: 0.4rem;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.8rem;
    font-size: 2.2rem;
    line-height: 3.2rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .value.empty {
    font-size: 1.15rem;
    font-weight: 400;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .detail {
    margin-top: auto;
    font-size: 1.2rem;
    line-height: 1.8rem;
    --number-flow-mask-height: 0px;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .detail.link {
    align-self: flex-start;
    max-width: 100%;
    padding: 0;
    border: none;
    background: none;
    font-family: inherit;
    cursor: pointer;

    &:hover {
      color: var(--color-text-hover);
    }
  }

  .chart-row {
    margin-top: auto;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 0.8rem;
  }

  .rate {
    font-size: 1.2rem;
    line-height: 1.8rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .bars {
    height: 1.6rem;
    display: flex;
    align-items: stretch;
    gap: 0.4rem;
  }

  .bar {
    width: 1rem;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 1px;
  }

  .bar span {
    border-radius: 2px;
  }

  .ratio {
    flex: 1;
    align-self: center;
    margin-left: 0.4rem;
    height: 0.4rem;
    display: flex;
    gap: 2px;
  }

  .ratio span {
    flex-basis: 0;
    border-radius: 2px;
  }

  .success {
    background-color: var(--color-success);
  }

  .failed {
    min-height: 3px;
    background-color: var(--color-error);
  }

  .empty-bar {
    height: 2px;
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme.colorBorderSubtle};
  }
`;

export { Wrapper };
