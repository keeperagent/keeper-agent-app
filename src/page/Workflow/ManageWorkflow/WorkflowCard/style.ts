import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { cardStyle } from "@/style/card";

const CardWrapper = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  ${cardStyle}

  &.selected {
    border-color: var(--color-primary-light);
  }

  .checkbox {
    position: absolute;
    top: 0.8rem;
    left: 0.8rem;
    padding: 0.5rem;
    border-radius: 0.6rem;
    background-color: ${({ theme }: { theme: ITheme }) => theme.colorBgPrimary};
    opacity: 0;
    transition: opacity 0.2s ease-in-out;
  }

  &:hover .checkbox,
  .checkbox:focus-within,
  .selecting & .checkbox {
    opacity: 1;
  }

  .body {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 1.2rem 1.4rem;
    border-top: 1px solid
      ${({ theme }: { theme: ITheme }) => theme.colorBorderSubtle};
  }

  .title {
    display: flex;
    align-items: center;
    gap: 0.8rem;
  }

  .name,
  .note,
  .date {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name {
    font-size: 1.4rem;
    font-weight: 600;
    cursor: pointer;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};

    &:hover {
      color: var(--color-text-hover);
    }
  }

  .note,
  .info,
  .date {
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .note {
    height: 1.8rem;
    margin-top: 0.5rem;
  }

  .info {
    margin-top: 1.2rem;
    margin-bottom: 1.2rem;

    .campaign {
      cursor: pointer;
      transition: color 0.2s ease-in-out;

      &:hover,
      &.ant-dropdown-open {
        color: var(--color-primary-light);
      }
    }
  }

  .footer {
    display: flex;
    align-items: center;
    margin-top: auto;
    padding-top: 1.2rem;
    border-top: 1px solid
      ${({ theme }: { theme: ITheme }) => theme.colorBorderSubtle};

    .date {
      flex: 1;
      min-width: 0;
      margin-right: 0.8rem;
      font-size: 1.1rem;
      opacity: 0.8;
    }
  }
`;

const MenuButtonWrapper = styled.button`
  width: 3rem;
  height: 3rem;
  margin: -0.5rem -0.6rem -0.5rem auto;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  border: 0;
  border-radius: 0.8rem;
  background-color: transparent;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  transition: background-color 0.2s ease-in-out;

  &:hover,
  &.ant-dropdown-open {
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme.colorBorderSubtle};
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-light);
  }

  svg {
    width: 1.6rem;
    height: 1.6rem;
  }
`;

const PreviewWrapper = styled.div`
  height: 13rem;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background-color: ${({ theme }: { theme: ITheme }) =>
    theme.colorBgTransparentLight};
  background-image: radial-gradient(
    ${({ theme }: { theme: ITheme }) => theme.colorBorderSubtle} 1px,
    transparent 1px
  );
  background-size: 1.4rem 1.4rem;

  svg {
    width: 100%;
    height: 100%;
    opacity: 0.85;
  }

  .edge {
    fill: none;
    stroke: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    stroke-opacity: 0.35;
    stroke-width: 1.2;
    vector-effect: non-scaling-stroke;

    &.error {
      stroke: var(--color-error);
      stroke-opacity: 0.6;
      stroke-dasharray: 3 3;
    }
  }
`;

const MenuPopupWrapper = styled.div`
  && .ant-dropdown-menu-item {
    font-size: 1.2rem;
  }

  && .ant-dropdown-menu-item svg {
    width: 1.2rem;
    height: 1.2rem;
    min-width: 1.2rem;
  }
`;

export { CardWrapper, MenuButtonWrapper, PreviewWrapper, MenuPopupWrapper };
