import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  --line: 1px solid
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};

  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;

  .chart {
    flex: 6 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .toolbar {
    flex-shrink: 0;
    height: 3.8rem;
    display: flex;
    align-items: center;
    gap: 1.6rem;
    padding: 0 1.4rem;
    border-bottom: var(--line);
  }

  .time-frame {
    width: 2.8rem;
  }

  .chart-body {
    flex: 1;
    min-height: 0;
    display: flex;
  }

  .tool-list {
    flex-shrink: 0;
    width: 5rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-around;
    border-right: var(--line);
  }

  .tool {
    width: 2rem;
    height: 2rem;
  }

  .plot {
    flex: 1;
    min-width: 0;
    display: flex;
    padding: 0 1.2rem;
  }

  .candle {
    flex: 1;
    position: relative;
  }

  .wick {
    position: absolute;
    left: calc(50% - 0.5px);
    width: 1px;
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  }

  .body {
    position: absolute;
    left: 12%;
    width: 76%;
    min-height: 2px;
    border-radius: 0.1rem;
  }

  .volume {
    position: absolute;
    bottom: 0;
    left: 12%;
    width: 76%;
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
    opacity: 0.6;
  }

  .price-list {
    flex-shrink: 0;
    width: 9rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-around;
  }

  .price {
    width: 6rem;
    height: 1.2rem;
  }

  .time-list {
    flex-shrink: 0;
    height: 3.2rem;
    display: flex;
    align-items: center;
    justify-content: space-around;
    padding: 0 9rem 0 5rem;
    border-top: var(--line);
  }

  .time {
    width: 3.6rem;
    height: 1.2rem;
  }

  .trade {
    flex: 4 1 0;
    min-height: 0;
    overflow: hidden;
    border-top: var(--line);
  }

  .tab-list {
    height: 3.9rem;
    display: flex;
    align-items: center;
    gap: 2.4rem;
    padding: 0 1.4rem;
    border-bottom: var(--line);
  }

  .tab {
    width: 7rem;
  }

  .trade-row {
    height: 3.5rem;
    display: flex;
    align-items: center;
    border-bottom: var(--line);
  }

  .cell {
    flex: 1;
    padding: 0 1.4rem;
  }

  .cell-text {
    width: 70%;
    height: 1.2rem;
  }
`;

export { Wrapper };
