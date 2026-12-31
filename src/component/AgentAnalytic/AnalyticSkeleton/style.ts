import styled from "styled-components";
import { Wrapper as AnalyticWrapper } from "../style";
import { TILE_MASK, TREND_MASK } from "./shape";

export const SkeletonWrapper = styled(AnalyticWrapper)`
  pointer-events: none;

  .period {
    width: 13.2rem;
    height: 3.2rem;
    border-radius: 0.6rem;
  }

  .updated {
    width: 20rem;
  }

  .trend,
  .heatmap {
    box-sizing: border-box;
  }

  .stat-value,
  .stat-label,
  .chart-title {
    display: flex;
    align-items: center;

    &::before {
      content: "\\200b";
    }
  }

  .stat-value .bar {
    width: 5rem;
    height: 2.4rem;
  }

  .stat-label .bar {
    width: 7rem;
    height: 1.1rem;
  }

  .chart-title .bar {
    width: 12rem;
    height: 1.1rem;
  }

  .trend {
    height: 24rem;
    padding: 2rem 1rem 3rem 4.5rem;

    .shape {
      height: 100%;
      border-radius: 0;
      mask: ${TREND_MASK} 0 0 / 100% 100% no-repeat;
    }
  }

  .heatmap {
    display: flex;
    gap: 1rem;
    height: 22rem;
    padding: 1rem 1rem 2.4rem;

    .list-day {
      display: flex;
      flex-direction: column;
      justify-content: space-around;
    }

    .day {
      width: 2rem;
      height: 1rem;
    }

    .shape {
      flex: 1;
      height: 100%;
      border-radius: 0;
      mask: ${TILE_MASK} 0 0 / calc(100% / 24) calc(100% / 7);
    }
  }

  .legend {
    width: 11rem;
    height: 1.1rem;
  }
`;
