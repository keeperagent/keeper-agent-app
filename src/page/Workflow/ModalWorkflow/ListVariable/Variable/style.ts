import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  border-radius: 1rem;
  background-color: ${({ theme }: { theme: ITheme }) =>
    theme?.colorBgTransparentLight};
  padding: 1.5rem 1.5rem 0;
  position: relative;
  transition: border-color 0.2s ease;

  &:focus-within {
    border-color: color-mix(in srgb, var(--color-primary) 50%, transparent);
  }

  .ant-form-item .ant-form-item-label > label {
    font-size: 1.2rem !important;
    color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorTextSecondary} !important;
  }

  .tool {
    position: absolute;
    top: 1.5rem;
    right: 1.5rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;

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
`;

export { Wrapper };
