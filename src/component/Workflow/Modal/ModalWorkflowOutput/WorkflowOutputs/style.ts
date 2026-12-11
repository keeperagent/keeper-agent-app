import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  max-height: 60vh;
  overflow-y: auto;

  .output {
    border: 1px dashed
      ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    border-radius: 0.5rem;
    padding: 1rem;

    &:not(:last-of-type) {
      margin-bottom: var(--margin-bottom);
    }
  }

  .output-header {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    margin-bottom: 0.7rem;

    .ant-tag {
      margin: 0;
    }

    .copy-icon {
      margin-left: auto;
      display: flex;
      justify-content: center;
      align-items: center;
      cursor: pointer;

      &:hover {
        svg {
          fill: var(--color-primary);
        }
      }

      svg {
        width: 1.5rem;
        height: 1.5rem;
        min-width: 1.5rem;
        min-height: 1.5rem;
      }
    }
  }

  .value {
    background: rgba(128, 128, 128, 0.12);
    border-radius: 0.5rem;
    padding: 0.7rem 1rem;
    white-space: pre-wrap;
    word-break: break-all;
    font-size: 1.1rem;
    max-height: 12rem;
    overflow-y: auto;
  }

  .empty {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    text-align: center;
    padding: 2rem 0;
  }
`;

export { Wrapper };
