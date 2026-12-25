import styled from "styled-components";
import { ITheme } from "@/style/theme";

const MenuWrapper = styled.div`
  position: absolute;
  top: 0;
  left: 0;

  // overwrite default style of @szhsin/react-menu
  .szh-menu {
    background-color: ${({ theme }: { theme: ITheme }) => theme?.colorBgCard};
    border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
    border-radius: 0.8rem;

    .szh-menu__item {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
      font-size: 1.2rem;
      padding: 0.7rem 1.5rem;
    }

    .szh-menu__item--hover {
      background-color: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 18%,
        transparent
      );
    }
  }
`;

const MenuItemWrapper = styled.div`
  width: 100%;
  display: flex;
  align-items: center;
  padding-right: 3rem;

  &.disable {
    cursor: not-allowed;
    opacity: 0.5;
  }

  .icon {
    display: flex;
    align-items: center;
    margin-right: 1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};

    &.agent {
      color: ${({ theme }: { theme: ITheme }) => theme?.ghostBtnColor};
    }

    svg {
      width: 1.5rem;
      height: 1.5rem;
      min-width: 1.5rem;
      min-height: 1.5rem;
    }
  }

  .label {
    flex-basis: 1;
    margin-right: auto;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    font-weight: 500;
    font-size: 1.3rem;
  }
`;

export { MenuWrapper, MenuItemWrapper };
