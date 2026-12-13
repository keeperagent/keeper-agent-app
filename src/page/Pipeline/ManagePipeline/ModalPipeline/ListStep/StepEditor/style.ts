import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  border: 1px dashed
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderHover};
  border-radius: 0.5rem;
  padding: 1rem 2rem;
  position: relative;

  &.disabled {
    opacity: 0.5;
  }

  .tool {
    position: absolute;
    top: 1rem;
    right: 1.1rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;

    .enabled-toggle,
    .order,
    .delete,
    .insert {
      flex: 0 0 2rem;
      width: 2rem;
      height: 2rem;
      line-height: 1;
      border-radius: 3px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .enabled-toggle {
      background-color: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 15%,
        transparent
      );
      transition: background-color 0.15s ease;

      svg {
        width: 1rem;
        height: 1rem;
      }

      &.on {
        background-color: ${({ theme }: { theme: ITheme }) =>
          theme?.colorPrimary};
      }
    }

    .order {
      background-color: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 25%,
        transparent
      );
      font-size: 1rem;
      font-weight: 500;
      cursor: default;
    }

    .delete,
    .insert {
      background-color: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 15%,
        transparent
      );
      transition: background-color 0.15s ease;

      svg {
        fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      }
    }

    .delete svg {
      width: 1.3rem;
      height: 1.3rem;
    }

    .insert svg {
      width: 0.9rem;
      height: 0.9rem;
    }

    .delete:hover {
      background-color: var(--background-error);

      svg {
        fill: var(--color-error);
      }
    }

    .insert:hover {
      background-color: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorPrimary} 30%,
        transparent
      );

      svg {
        fill: ${({ theme }: { theme: ITheme }) => theme?.colorPrimary};
      }
    }
  }

  .input-password-wrapper {
    .ant-form-item {
      margin-bottom: 0 !important;
    }
  }
`;

const OptionWrapper = styled.div`
  padding-bottom: 0.5rem;

  &:hover {
    .name {
      color: var(--color-text-hover);
    }
  }

  .name {
    font-size: 1.3rem;
    font-weight: 500;
  }

  .description {
    font-size: 1.1rem;
    font-weight: 300;
  }
`;

export { Wrapper, OptionWrapper };
