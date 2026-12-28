import styled from "styled-components";

const Wrapper = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  font-size: 1.6rem;
  margin-top: var(--margin-top);

  .chart {
    width: 100%;
    margin-bottom: 3rem;
  }

  .relationship-graph {
    width: 100%;
    margin-bottom: 3rem;
  }

  .file-statistic {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    width: 100%;
    margin-top: var(--margin-top-large);
  }
`;

export { Wrapper };
