import styled from "styled-components";
import { ITheme } from "@/style/theme";

const SidebarWrapper = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  background-color: ${({ theme }: { theme: ITheme }) => theme.colorBgPrimary};
  height: 100vh;
  width: 21rem;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  box-sizing: border-box;
  z-index: 2;
  border-right: 0.5px solid
    ${({ theme }: { theme: ITheme }) => theme.colorBorder};

  & a {
    text-decoration: none;
  }

  .footer {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 1rem 1.2rem 1rem 1.7rem;
    border-top: 0.5px solid
      ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  }

  .toggle {
    flex-shrink: 0;
    display: flex;
    justify-content: center;
    align-items: center;
    width: 3rem;
    height: 3rem;
    border-radius: 0.8rem;
    cursor: pointer;
    transition: background 0.15s ease;

    svg {
      width: 1.3rem;
      height: 1.3rem;
      fill: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    }

    &:hover {
      background: ${({ theme }: { theme: ITheme }) => theme.colorBorderSubtle};

      svg {
        fill: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
      }
    }
  }

  &.close {
    width: 7rem;

    .footer {
      flex-direction: column;
      padding: 1rem;
    }

    .logo-wrapper {
      width: 100%;

      .logo {
        margin-right: 0;
        height: 4rem;
        width: 4rem;
      }

      .text {
        display: none;
      }
    }
  }

  .logo-wrapper {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2rem;

    .logo {
      height: 5.5rem;
      width: 5.5rem;
    }

    .text {
      margin-left: 0.5rem;
      display: flex;
      flex-direction: column;
      text-transform: uppercase;
      font-weight: 700;
      font-size: 1.2rem;
      color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
      letter-spacing: 2px;
    }
  }

  &.close {
    .menu-item-wrapper {
      .menu-item {
        margin: 0 1rem;

        &__icon {
          height: 2.3rem;
          width: 2.3rem;

          & svg {
            height: 1.5rem;
            width: 1.5rem;
            min-width: 1.5rem;
            min-height: 1.5rem;
          }
        }
      }

      &.active {
        padding: 0 1rem;

        .menu-item {
          margin: 0 1rem;
        }
      }
    }
  }

  .menu {
    position: relative;
    height: 100%;
    margin: 0;
    margin-top: 1.2rem;
    overflow: visible;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 0 1.7rem;
    padding-bottom: 2rem;
    list-style: none;
  }

  .menu-indicator,
  .menu-ghost {
    position: absolute;
    top: 0;
    left: 0;
    height: 0;
    opacity: 0;
    border-radius: 1rem;
    background: ${({ theme }: { theme: ITheme }) => theme.menuBgActive};
    pointer-events: none;
    z-index: 0;
  }

  &.close {
    .menu {
      padding: 0;

      .menu-item-wrapper {
        .menu-item {
          display: flex;
          justify-content: center;
          align-items: center;
          margin: 0;

          &__icon {
            margin-right: 0;
          }

          &__label {
            display: none;
          }

          &__notification {
            display: none;
          }
        }
      }
    }
  }
`;

interface MenuItemProps {
  isLightMode?: boolean;
  isSidebarOpen?: boolean;
}

const MenuItemWrapper = styled.li`
  position: relative;
  z-index: 1;
  list-style: none;
  width: 100%;
  margin-bottom: ${({ isSidebarOpen }: MenuItemProps) =>
    isSidebarOpen ? "0.4rem" : "0.6rem"};
  transition: margin-bottom 0.3s ease-in-out;

  &.active {
    .menu-item {
      background: transparent;

      &:hover .menu-item__icon {
        animation: none;
      }

      &:hover {
        .menu-item__label {
          color: ${({ theme }: { theme: ITheme }) =>
            theme.menuLabelActiveColor};
        }
      }

      &__label {
        color: ${({ theme }: { theme: ITheme }) => theme.menuLabelActiveColor};
        font-weight: 600;
      }

      &__icon {
        & svg {
          fill: ${({ theme }: { theme: ITheme }) => theme.menuLabelActiveColor};
        }
      }
    }
  }

  &:hover {
    cursor: pointer;
  }

  .menu-item.single {
    padding: 0.7rem 1rem;
  }

  .menu-item {
    display: flex;
    align-items: center;
    width: 100%;
    border-radius: 1rem;

    &:hover {
      .menu-item__icon {
        animation: shake 0.3s;
      }

      .menu-item__label {
        color: ${({ theme }: { theme: ITheme }) => theme.colorPrimary};
      }
    }

    &__icon {
      height: 2.5rem;
      width: 2.5rem;
      color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
      font-size: ${({ isSidebarOpen }: MenuItemProps) =>
        isSidebarOpen ? "1.5rem" : "1.7rem"};
      margin-right: 1.1rem;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: ${({ isSidebarOpen }) => (isSidebarOpen ? "0.8rem" : "0.7rem")};
      border-radius: 3px;
      transition: all 0.3s ease-in-out;

      & svg {
        height: 1.7rem;
        width: 1.7rem;
        min-width: 1.7rem;
        min-height: 1.7rem;
      }
    }

    &__label {
      color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
      font-size: 1.3rem;
      font-weight: 500;
    }
  }
`;

const MenuSectionWrapper = styled.li`
  list-style: none;
  margin: 2rem 0 0.8rem;
  padding: 0 1rem;
  font-size: 0.95rem;
  font-weight: 700;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  opacity: 0.7;

  &.collapsed {
    margin: 1.4rem 0;
  }

  .line {
    width: 2rem;
    height: 1px;
    margin: 0 auto;
    background-color: ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  }
`;

export { SidebarWrapper, MenuItemWrapper, MenuSectionWrapper };
