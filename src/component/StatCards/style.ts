import styled, { css } from "styled-components";
import { ITheme } from "@/style/theme";
import { cardBaseStyle } from "@/style/card";

const chainColors = css`
  .chain-evm {
    background-color: #627eea;
  }

  // the same colors as the Solana logo
  .chain-solana {
    background-image: linear-gradient(90deg, #9945ff, #19fb9b);
  }

  .chain-sui {
    background-color: #4da2ff;
  }

  // the Aptos logo is black, or white on the dark theme
  .chain-aptos {
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme.colorTextPrimary};
  }

  .chain-other {
    background-color: ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  }
`;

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
    padding-top: 0.4rem;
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

  // wallet cards: 30 bars share the space next to the number
  .bars.dense {
    flex: 1;
    align-self: center;
    margin: 0 0 0 0.4rem;
    gap: 2px;
  }

  .bars.dense .bar {
    width: auto;
    flex: 1;
  }

  .bars .total {
    background-color: var(--color-primary);
  }

  // campaign card: 7 bars on the right of the number
  .value .bars.week {
    align-self: center;
  }

  .chains {
    display: flex;
    gap: 1.2rem;
  }

  .chain,
  .chains .dot {
    display: inline-flex;
    align-items: center;
  }

  .chains .logo {
    width: 1.2rem;
    height: 1.2rem;
    margin-right: 0.5rem;
    object-fit: contain;
  }

  .chains .dot {
    width: 0.6rem;
    height: 0.6rem;
    margin-right: 0.5rem;
    border-radius: 50%;
  }

  ${chainColors}

  // active wallets: the used part and the rest
  .used {
    background-color: var(--color-primary);
  }

  .idle {
    background-color: ${({ theme }: { theme: ITheme }) => theme.colorBorder};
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

const TopFailingWrapper = styled.button`
  flex: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  margin-top: 0.4rem;
  padding: 0;
  border: none;
  background: none;
  font-family: inherit;
  text-align: left;
  cursor: pointer;

  .step {
    max-width: 100%;
    font-size: 1.6rem;
    line-height: 3.2rem;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .detail {
    max-width: 100%;
  }

  &:hover .step {
    color: var(--color-text-hover);
  }
`;

const TabStatsWrapper = styled(Wrapper)`
  margin: 0 0 2.4rem 0;
`;

const StatList = styled.div`
  width: 28rem;
  font-size: 1.2rem;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};

  .row {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    height: 2.4rem;
  }

  .dot {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .dot.other {
    background-color: ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  }

  .name {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .percent {
    width: 3.6rem;
    text-align: right;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }
`;

const ChainList = styled.div`
  width: 18rem;
  font-size: 1.2rem;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};

  .row {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    height: 2.4rem;
  }

  .logo,
  .dot {
    width: 1.4rem;
    height: 1.4rem;
    object-fit: contain;
  }

  .dot {
    border: 0.4rem solid transparent;
    border-radius: 50%;
    background-clip: padding-box;
  }

  .name {
    flex: 1;
  }

  .percent {
    width: 3.6rem;
    text-align: right;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  ${chainColors}
`;

export {
  Wrapper,
  TabStatsWrapper,
  StatList,
  ChainList,
  chainColors,
  TopFailingWrapper,
};
