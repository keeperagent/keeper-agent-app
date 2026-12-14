import styled from "styled-components";
import { ITheme } from "@/style/theme";

const IconButton = styled.div`
  cursor: pointer;
  display: flex;
  align-items: center;

  svg {
    width: 1.5rem;
    height: 1.5rem;
    min-width: 1.5rem;
    min-height: 1.5rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

const DurationWrapper = styled.div`
  .item {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    font-size: 1.2rem;
    padding: 0.5rem 1rem;

    .label {
      margin-right: 0.5rem;
      white-space: nowrap;
      display: flex;
      align-items: center;

      .icon {
        border-radius: 0.2rem;
        width: 1rem;
        height: 1rem;
        margin-right: 1rem;
        flex-shrink: 0;
      }
    }

    .value {
      margin-left: 2rem;
      white-space: nowrap;
    }

    &.log-markdown {
      max-width: 40rem;
      max-height: 30rem;
      overflow-y: auto;

      p,
      li,
      ul,
      ol,
      h1,
      h2,
      h3,
      h4 {
        font-size: 1.2rem;
        line-height: 1.6;
        white-space: normal;
      }

      code {
        font-size: 1.1rem;
        background: ${({ theme }: { theme: ITheme }) =>
          theme?.colorBgTransparent};
        padding: 0.1rem 0.3rem;
        border-radius: 0.3rem;
      }

      pre {
        background: ${({ theme }: { theme: ITheme }) =>
          theme?.colorBgTransparent};
        padding: 0.8rem;
        border-radius: 0.4rem;
        overflow-x: auto;
      }
    }
  }

  .divider {
    height: 1px;
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
    margin: 0.3rem 1rem;
  }
`;

export { IconButton, DurationWrapper };
