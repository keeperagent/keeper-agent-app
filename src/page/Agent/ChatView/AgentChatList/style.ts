import styled from "styled-components";
import { calmScrollbar } from "@/style/scrollbar";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  width: 100%;
  min-width: 0;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;

  .search-box {
    flex-shrink: 0;
    width: calc(100% - 1rem);
    margin-bottom: 1rem;
  }

  .agent-list {
    flex: 1;
    min-height: 0;
    margin-right: 0.2rem;
    padding-right: 0.3rem;
    overflow-x: hidden;
    overflow-y: auto;
    ${calmScrollbar}
  }

  .agent-item {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1rem 1.2rem;
    cursor: pointer;
    border-bottom: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
    transition: background 0.15s ease-in-out;

    &:hover {
      background: ${({ theme }: { theme: ITheme }) =>
        theme?.colorBgTransparent};
    }

    &.active {
      background: var(--color-bg-primary);
      border-bottom-color: transparent;

      .agent-item__name {
        color: var(--color-text-hover);
      }
    }
  }

  .agent-item__body {
    flex: 1;
    min-width: 0;
  }

  .agent-item.has-topic .agent-item__row + div {
    margin-top: 0.2rem;
  }

  .agent-item__row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.8rem;
  }

  .agent-item__name-group {
    display: flex;
    align-items: center;
    gap: 1rem;
    min-width: 0;
    flex: 1;
  }

  .agent-item__name {
    font-size: 1.3rem;
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .agent-item__main-dot {
    flex-shrink: 0;
    width: 0.6rem;
    height: 0.6rem;
    border-radius: 50%;
    background: var(--color-text-hover);
  }

  .agent-item__time {
    flex-shrink: 0;
    font-size: 1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .new-topic-button {
    margin: -0.2rem -0.4rem -0.2rem 0;
    align-self: center;
  }

  .agent-item__preview {
    margin-top: 0.2rem;
    font-size: 1.15rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

export { Wrapper };
