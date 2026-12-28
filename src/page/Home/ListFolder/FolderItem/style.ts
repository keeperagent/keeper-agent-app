import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  display: flex;
  background-color: ${({ theme }: { theme: ITheme }) => theme?.colorBgTag};
  padding: 1.2rem 1rem;
  border-radius: var(--border-radius);
  cursor: pointer;
  border: 0.5px solid transparent;

  &.dark-mode {
    border: 0.5px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  }

  &:hover {
    border: 0.5px dashed
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderInput};
  }

  img {
    width: 3.5rem;
    height: 3.5rem;
    margin-right: 0.5rem;
  }

  .detail {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    flex-grow: 1;
    min-width: 0;

    .name {
      font-size: 1.2rem;
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};

      .campaign {
        font-weight: 400;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      }
    }

    .statistic {
      display: flex;
      justify-content: space-between;

      .last-edit {
        font-size: 1.1rem;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      }

      .size {
        font-size: 1rem;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
        font-weight: 500;
      }
    }
  }
`;

const TooltipContent = styled.div`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.5rem 1.6rem;
  align-items: baseline;
  padding: 0.3rem 0.2rem;
  font-size: 1.1rem;
  line-height: 1.4;

  .label {
    color: rgba(255, 255, 255, 0.5);
  }

  .value {
    color: white;
    font-weight: 500;
    word-break: break-word;
  }

  .folder-name {
    color: rgba(255, 255, 255, 0.75);
    font-weight: 400;
  }
`;

export { TooltipContent, Wrapper };
