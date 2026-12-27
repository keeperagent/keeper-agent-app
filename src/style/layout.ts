import styled from "styled-components";

export const FillHeightPage = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 1rem 3rem;
  box-sizing: border-box;
`;

export const TableFillWrapper = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
`;

export const TabRow = styled.div`
  display: flex;
  justify-content: space-between;
  width: 100%;
  flex-shrink: 0;

  .ant-tabs-nav {
    margin-bottom: 2.2rem;
  }

  .tab-action {
    display: flex;
    align-items: flex-start;
    padding-top: 1.8rem;
    flex-shrink: 0;
  }
`;
