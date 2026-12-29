import styled from "styled-components";

const PageWrapper = styled.div`
  width: 100%;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 1.6rem;
  overflow-y: auto;

  .main-splitter {
    width: 100%;
    height: 100%;
    max-height: 100%;
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
  }

  .chart-wrapper {
    height: 100%;
  }

  .chat-list-wrapper {
    height: 100%;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .right-wrapper {
    height: 100%;
    min-width: 20rem;
    min-height: 0;
    border-radius: var(--border-radius);
    display: flex;
    flex-direction: column;

    .agent-view-wrapper {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
  }

  .main-splitter {
    .chart-panel {
      display: flex;
      flex-direction: column;
      min-width: 20rem;
      padding-right: 0.75rem;
      overflow: hidden;
    }

    .chat-panel {
      min-width: 20rem;
      padding-left: 1.05rem;
      overflow: hidden;
    }
  }
`;

export { PageWrapper };
