import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  .hint {
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    margin-bottom: var(--margin-bottom);
  }

  .output-card {
    border: 1px dashed
      ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    padding: 1rem 1rem 0 1rem;
    border-radius: 0.5rem;
    margin-bottom: var(--margin-bottom);

    .card-title {
      display: flex;
      align-items: center;
      margin-bottom: var(--margin-bottom);
    }

    .remove-icon {
      display: flex;
      justify-content: center;
      align-items: center;
      cursor: pointer;
      margin-left: 0.7rem;

      &:hover {
        svg {
          fill: var(--color-primary);
        }
      }

      svg {
        width: 1.7rem;
        height: 1.7rem;
        min-width: 1.7rem;
        min-height: 1.7rem;
      }
    }
  }

  .add {
    display: flex;
    justify-content: center;
    align-items: center;
    margin-bottom: var(--margin-bottom);

    .icon {
      border: 1px dashed
        ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 0.5rem;
      border-radius: 0.5rem;
      cursor: pointer;

      &:hover {
        border: 1px dashed
          ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};

        svg {
          fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
        }
      }

      svg {
        height: 1rem;
        width: 1rem;
        min-width: 1rem;
        min-height: 1rem;
        fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      }
    }
  }
`;

export { Wrapper };
