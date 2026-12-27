import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.span`
  display: inline-flex;
  max-width: 100%;
  gap: 0.6rem;
  cursor: pointer;

  &:hover {
    color: var(--color-text-hover);
  }

  .item-name {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .more {
    flex-shrink: 0;
    align-self: center;
    padding: 0.2rem 0.7rem;
    border-radius: 1rem;
    font-size: 1.1rem;
    line-height: 1.2;
    background: var(--ant-color-fill-secondary);
  }

  .more,
  &.empty {
    cursor: default;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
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
  }

  .description {
    font-size: 1rem;
    font-weight: 300;
  }

  .ant-badge-status-dot {
    width: 0.8rem !important;
    height: 0.8rem !important;
  }
`;

export { Wrapper, OptionWrapper };
