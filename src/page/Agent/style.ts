import styled from "styled-components";

const Wrapper = styled.div`
  width: 100%;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  font-size: 1.6rem;

  .tab {
    display: flex;
    justify-content: flex-start;
    align-items: center;
    width: 100%;
    gap: 12px;
    flex-wrap: wrap;

    .tab-right {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .balance-button + * {
      margin-left: 0;
    }
  }

  > *:not(.tab) {
    flex: 1;
    width: 100%;
  }

  .loading-container {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 200px;
  }
`;

export { Wrapper };
