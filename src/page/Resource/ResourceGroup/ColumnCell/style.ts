import styled, { css } from "styled-components";
import { ITheme } from "@/style/theme";

const tagStyle = css`
  .tag {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    max-width: 100%;
    padding: 0.1rem 0.8rem;
    font-size: 1.2rem;
    line-height: 1.8rem;
    border-radius: 0.6rem;
    background-color: rgba(133, 122, 233, 0.15);
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .text {
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  svg {
    flex-shrink: 0;
    width: 1.1rem;
    height: 1.1rem;
  }
`;

const CellWrapper = styled.span`
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  gap: 0.6rem;

  ${tagStyle}

  .more {
    flex-shrink: 0;
    padding: 0.2rem 0.7rem;
    border-radius: 1rem;
    font-size: 1.1rem;
    line-height: 1.2;
    background: var(--ant-color-fill-secondary);
  }

  .more,
  &.empty {
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }
`;

const TagList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  max-width: 32rem;

  ${tagStyle}
`;

export { CellWrapper, TagList };
