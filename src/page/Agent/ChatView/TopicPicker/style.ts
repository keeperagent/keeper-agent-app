import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  flex: 1 1 auto;
  width: 14rem;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.4rem;

  .picker {
    min-width: 0;
    max-width: 20rem;
    height: 3.2rem;
    padding: 0 1rem;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    font-size: 1.3rem;
    font-weight: 500;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    cursor: pointer;
    border: none;
    border-radius: 0.6rem;
    background: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 5%,
      transparent
    );

    &:hover,
    &.ant-popover-open {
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

  .picker-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .arrow {
    flex-shrink: 0;
    font-size: 0.9rem;
  }
`;

const PanelWrapper = styled.div`
  width: 32rem;
  min-height: 6rem;
  max-height: min(41rem, 60vh);
  padding: 1.2rem 0.7rem 0.8rem 1.2rem;
  display: flex;
  flex-direction: column;

  && .topic-list {
    margin-right: 0;
    padding-right: 0;
  }

  && .search-box {
    width: calc(100% - 0.5rem);
  }

  && .date-group:first-child {
    padding-top: 0.4rem;
  }
`;

export { Wrapper, PanelWrapper };
