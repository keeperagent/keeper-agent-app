import styled from "styled-components";

const Wrapper = styled.div`
  padding: 0 0.5rem;
  margin-top: 0.8rem;

  .collapse {
    .ant-collapse-header {
      padding: 0.2rem 0;
      font-size: 1.1rem;
      display: flex;
      align-items: center;

      .ant-collapse-arrow {
        font-size: 1rem;
      }
    }

    .ant-collapse-content-box {
      padding-block: 0 !important;
      padding: 0 !important;
    }
  }

  .advanced {
    display: flex;
    margin: 0.5rem 0;

    .ant-btn {
      font-size: 1rem !important;
    }
  }
`;

export { Wrapper };
