import styled from "styled-components";

const PageWrapper = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  font-size: 1.6rem;

  .heading {
    width: 100%;
    margin-bottom: var(--margin-bottom-large);
    display: flex;
    align-items: center;
    justify-content: flex-start;
  }

  .list {
    display: grid;
    width: 100%;
    grid-template-columns: repeat(
      auto-fill,
      minmax(max(38rem, (100% - 3.3rem) / 3), 1fr)
    );
    gap: 1.6rem;

    .item {
      min-width: 0;
    }
  }

  .empty {
    display: flex;
    justify-content: center;
    align-items: center;
    flex-grow: 1;
    margin-top: 10vh;
  }
`;

export { PageWrapper };
