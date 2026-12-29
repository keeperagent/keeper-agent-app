import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const Wrapper = styled.section<{ $isOpen: boolean }>`
  margin-bottom: 1.2rem;
  border: 1px solid
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  border-radius: 1.2rem;
  background: ${({ theme }: { theme: ITheme }) => theme?.colorBgHistoryBody};
  overflow: hidden;

  /* ">" everywhere, so nothing inside the card gets these styles by mistake */
  & > .header {
    display: flex;
    align-items: center;
    gap: 1.2rem;
    width: 100%;
    padding: 1.4rem 1.6rem;
    border: none;
    background: none;
    font-family: inherit;
    text-align: left;
  }

  & > button.header {
    cursor: pointer;
    transition: background 0.2s ease-in-out;
    outline: none;

    /* only for the keyboard. Inside the card, because the card cuts what is outside */
    &:focus-visible {
      border-radius: 1.2rem;
      box-shadow: inset 0 0 0 1px var(--ant-color-primary);
    }

    &:hover {
      background: ${({ theme }: { theme: ITheme }) => theme?.colorBgNested};
    }
  }

  & > .header > .heading {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    /* fixed here, so the card looks the same inside and outside a form */
    line-height: 1.6;
  }

  & > .header > .heading > .title {
    font-size: 1.4rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }

  & > .header > .heading > .description,
  & > .header > .summary {
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  & > .header > .summary {
    max-width: 50%;
    text-align: right;
    animation: ${fadeIn} 0.25s ease;
  }

  & > .header > .extra {
    display: flex;
    flex-shrink: 0;
    gap: 1.2rem;
  }

  & > .header > .arrow {
    width: 1.4rem;
    height: 1.4rem;
    flex-shrink: 0;
    transform: rotate(${({ $isOpen }) => ($isOpen ? "90deg" : "0deg")});
    transition: transform 0.25s ease;
  }

  & > .content {
    /* 0fr -> 1fr: the browser can animate this up to the real height */
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: ${({ $isOpen }) => ($isOpen ? "1fr" : "0fr")};
    opacity: ${({ $isOpen }) => ($isOpen ? 1 : 0)};
    /* the keyboard must not reach the fields of a closed card */
    visibility: ${({ $isOpen }) => ($isOpen ? "visible" : "hidden")};
    transition:
      grid-template-rows 0.25s ease,
      opacity 0.25s ease,
      visibility 0.25s;
  }

  & > .content > .clip {
    min-height: 0;
    overflow: hidden;
  }

  & > .content > .clip > .body {
    padding: 1.6rem 1.6rem 0.1rem;
    border-top: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  }

  @media (prefers-reduced-motion: reduce) {
    & > .content,
    & > .header > .arrow {
      transition: none;
    }

    & > .header > .summary {
      animation: none;
    }
  }

  .ant-form-item-extra {
    margin-top: 0.5rem;
    font-size: 1.1rem;
    line-height: 1.4;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

export { Wrapper };
