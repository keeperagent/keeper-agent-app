import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { collapsedSidebarWidth, sidebarMotion, sidebarWidth } from "../style";

// the texts hide fast, and come back a bit after the sidebar starts to open
const textFadeIn = "opacity 0.17s ease 0.08s";
const textFadeOut = "opacity 0.1s ease";

const SidebarWrapper = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  background-color: ${({ theme }: { theme: ITheme }) => theme.colorBgPrimary};
  height: 100vh;
  width: ${sidebarWidth};
  transition: width ${sidebarMotion};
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

  .edge {
    display: none;
    position: absolute;
    top: 0;
    left: 100%;
    width: 1px;
    height: 100%;
    overflow: visible;
    pointer-events: none;
  }

  .edge-fill {
    fill: ${({ theme }: { theme: ITheme }) => theme.colorBgPrimary};
  }

  .edge-line {
    fill: none;
    stroke: ${({ theme }: { theme: ITheme }) => theme.colorBorder};
    stroke-width: 0.5px;
  }

  /* the bending edge replaces the straight border while it moves */
  &.bending {
    border-right-color: transparent;

    .edge {
      display: block;
    }
  }

  .footer {
    position: relative;
    flex-shrink: 0;
    display: flex;
    align-items: flex-start;
    height: 6.2rem;
    padding: 1rem 4.6rem 1rem 1.25rem;
    overflow: hidden;
    border-top: 0.5px solid
      ${({ theme }: { theme: ITheme }) => theme.colorBorder};
    transition:
      height ${sidebarMotion},
      padding ${sidebarMotion};
  }

  .user-detail {
    transition: ${textFadeIn};
  }

  .toggle {
    position: absolute;
    right: 1.2rem;
    bottom: 1.6rem;
    display: flex;
    justify-content: center;
    align-items: center;
    width: 3rem;
    height: 3rem;
    border-radius: 0.8rem;
    cursor: pointer;
    transition:
      background 0.15s ease,
      right ${sidebarMotion},
      bottom ${sidebarMotion};

    svg {
      width: 1.3rem;
      height: 1.3rem;
      transition: transform ${sidebarMotion};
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
    width: ${collapsedSidebarWidth};

    .footer {
      height: 9.6rem;
      padding-right: 1.25rem;
    }

    .toggle {
      right: 2rem;
      bottom: 0.8rem;

      svg {
        transform: rotate(180deg);
      }
    }

    .user-detail,
    .logo-wrapper .text {
      opacity: 0;
      transition: ${textFadeOut};
    }

    .logo-wrapper .logo {
      transform: scale(0.73);
    }
  }

  .logo-wrapper {
    display: flex;
    align-items: center;
    padding: 2rem 0;
    overflow: hidden;

    .logo {
      height: 5.5rem;
      width: 5.5rem;
      margin-left: 0.75rem;
      transform: translateX(2.8rem);
      transition: transform ${sidebarMotion};
    }

    .text {
      margin-left: 3.3rem;
      white-space: nowrap;
      transition: ${textFadeIn};
      display: flex;
      flex-direction: column;
      text-transform: uppercase;
      font-weight: 700;
      font-size: 1.2rem;
      color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
      letter-spacing: 2px;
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
    /* the icons sit in the middle of the closed sidebar, so they stay in place
       when it opens */
    padding: 0 1.25rem 2rem;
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

  .menu-item__label,
  .menu-section .title {
    flex-shrink: 0;
    display: inline-block;
    white-space: nowrap;
    transform-origin: left center;
    --wave-delay: calc(40ms + var(--wave-order, 0) * 26ms);
    transition:
      opacity 0.16s ease var(--wave-delay),
      translate 0.34s cubic-bezier(0.34, 1.6, 0.64, 1) var(--wave-delay),
      scale 0.34s cubic-bezier(0.34, 1.6, 0.64, 1) var(--wave-delay);
  }

  &.close .menu-item__label,
  &.close .menu-section .title {
    opacity: 0;
    translate: -2.6rem 0;
    scale: 0.5;
    --wave-delay: calc(var(--wave-order, 0) * 16ms);
    transition:
      opacity 0.12s ease calc(30ms + var(--wave-delay)),
      translate 0.17s cubic-bezier(0.5, 0, 0.9, 0.4) var(--wave-delay),
      scale 0.17s cubic-bezier(0.5, 0, 0.9, 0.4) var(--wave-delay);
  }

  .menu-section .line {
    opacity: 0;
    transition: opacity 0.15s ease;
  }

  &.close .menu-section .line {
    opacity: 1;
    transition-delay: 0.1s;
  }

  @media (prefers-reduced-motion: reduce) {
    &,
    * {
      transition: none !important;
    }
  }
`;

interface MenuItemProps {
  isLightMode?: boolean;
}

const MenuItemWrapper = styled.li<MenuItemProps>`
  position: relative;
  z-index: 1;
  list-style: none;
  width: 100%;
  margin-bottom: 0.4rem;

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
      font-size: 1.5rem;
      flex-shrink: 0;
      margin-right: 1.1rem;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0.8rem;
      border-radius: 3px;

      & svg {
        height: 1.6rem;
        width: 1.6rem;
        min-width: 1.6rem;
        min-height: 1.6rem;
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
  position: relative;
  list-style: none;
  margin: 2rem 0 0.8rem;
  padding: 0 1rem;
  font-size: 0.95rem;
  font-weight: 700;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  opacity: 0.7;

  .line {
    position: absolute;
    top: 50%;
    left: 1.25rem;
    width: 2rem;
    height: 1px;
    background-color: ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  }
`;

export { SidebarWrapper, MenuItemWrapper, MenuSectionWrapper };
