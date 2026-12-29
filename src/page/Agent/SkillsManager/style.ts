import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const Wrapper = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;

  .actions {
    display: flex;
    gap: 1.5rem;
    align-items: center;
    width: 100%;
    margin-bottom: 2rem;

    .btn-add {
      margin-left: auto;
    }
  }

  .list-item {
    display: flex;
    flex-wrap: wrap;
    gap: 1.6rem;

    & > * {
      flex: 0 1 calc((100% - 3.2rem) / 3);
      min-width: 0;
    }
  }

  .pagination-wrap {
    margin-top: 2rem;
    display: flex;
    justify-content: center;
  }
`;

export const FormWrapper = styled.div`
  .list-file:empty {
    margin-top: 0;
  }

  label .title {
    font-size: 1.4rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }
`;
