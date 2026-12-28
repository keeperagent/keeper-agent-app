import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { cardBaseStyle } from "@/style/card";

const Wrapper = styled.div`
  left: 1.5rem;
  position: absolute;
  display: flex;
  align-items: center;

  & > * {
    margin-right: 1rem;
  }

  .tool {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    left: 21.5rem;

    gap: 0.8rem;

    .info {
      ${cardBaseStyle}
      border-radius: 0.8rem;
      border-color: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle} 60%,
        transparent
      );
      display: flex;
      flex-direction: column;
      justify-content: center;
      height: 3rem;
      padding: 0 1rem;
      line-height: 1.25;
      width: auto;
      transition: border-color 0.2s ease-in-out;

      &.clickable {
        cursor: pointer;
      }

      &.clickable:hover {
        border-color: ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
      }

      &.waiting .value {
        color: var(--color-yellow);
      }

      .label {
        font-size: 0.8rem;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
        white-space: nowrap;
      }

      .value {
        font-weight: 600;
        font-size: 1rem;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
        white-space: nowrap;
      }
    }

    .undo-redo {
      margin-left: 0.8rem;
    }

    .encryptKey {
      display: flex;
      justify-content: center;
      align-items: center;

      & > * {
        transform: scale(0.8);
        margin-bottom: 0 !important;
      }

      .icon {
        display: flex;
        justify-content: center;
        align-items: center;
        margin-left: -0.7rem;

        svg {
          width: 1.5rem;
          height: 1.5rem;
          min-width: 1.5rem;
          min-height: 1.5rem;
        }
      }
    }
  }
`;

const OptionWrapper = styled.div`
  padding-bottom: 0.5rem;
  cursor: pointer;

  &:hover {
    .name {
      color: var(--color-text-hover);
    }
  }

  .name {
    font-size: 1.3rem;
    font-weight: 500;
    transition: all 0.1s ease-in-out;
  }

  .description {
    font-size: 1rem;
    font-weight: 300;
  }
`;
export { Wrapper, OptionWrapper };
