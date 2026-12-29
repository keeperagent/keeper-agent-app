import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  .condition {
    text-transform: uppercase;
    font-size: 1.1rem;
    margin-bottom: 0.6rem;
    font-weight: 600;

    &.success {
      color: var(--color-success);
    }

    &.error {
      color: var(--color-error);
    }
  }

  .notify {
    & > div {
      margin-top: 0;
    }

    .title {
      font-size: 1.4rem;
      font-weight: 600;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }
  }
`;

export { Wrapper };
