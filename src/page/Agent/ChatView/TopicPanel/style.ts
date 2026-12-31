import styled from "styled-components";
import { calmScrollbar } from "@/style/scrollbar";
import { ITheme } from "@/style/theme";
import { Wrapper as TopicItemWrapper } from "../TopicItem/style";

const Wrapper = styled.div`
  width: 100%;
  min-width: 0;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;

  .header {
    flex-shrink: 0;
    padding: 0 0.4rem 0.8rem 0.2rem;
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .header-title {
    flex: 1;
    min-width: 0;
    font-size: 1.3rem;
    font-weight: 500;
    color: var(--color-text-hover);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .icon-button {
    width: 2.8rem;
    height: 2.8rem;
    padding: 0;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    cursor: pointer;
    border: none;
    border-radius: 0.6rem;
    background: transparent;

    &:hover {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
      background: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 10%,
        transparent
      );
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary-light);
    }
  }

  .search-box {
    flex-shrink: 0;
    width: calc(100% - 1rem);
    margin-bottom: 0.8rem;
  }

  .topic-list {
    flex: 1;
    min-height: 0;
    margin-right: 0.2rem;
    padding-right: 0.3rem;
    overflow-x: hidden;
    overflow-y: auto;
    ${calmScrollbar}

    ${TopicItemWrapper} {
      margin: 0;

      .topic {
        padding-left: 1.2rem;
      }

      .rename-input {
        padding-left: 1.2rem !important;
      }
    }
  }

  .date-group {
    padding: 2rem 1.2rem 0.4rem;
    font-size: 1.1rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};

    &:first-child {
      padding-top: 1.2rem;
    }
  }
`;

export { Wrapper };
